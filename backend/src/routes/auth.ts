import type { Response } from 'express'
import bcrypt from 'bcryptjs'
import crypto from 'crypto'
import pool from '../db.js'
import { bumpTokenVersion, generateToken } from '../middleware/auth.js'
import type { AuthRequest } from '../middleware/auth.js'
import { sendConfirmationEmail, sendPasswordResetEmail } from '../lib/email.js'
import { notify } from '../lib/sharedAlbums.js'

export const USERNAME_PATTERN = /^[a-zA-Z0-9_-]{3,15}$/
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const MIN_PASSWORD_LENGTH = 8
const MAX_PASSWORD_LENGTH = 128
const UPPERCASE_PATTERN = /[A-Z]/
const CONFIRMATION_COOLDOWN_SECONDS = 60
const RESET_COOLDOWN_SECONDS = 60
const REGISTRATIONS_ENABLED_KEY = 'registrations_enabled'

interface UserRow {
  id: number
  username: string
  password_hash: string | null
  is_admin: boolean
  token_version?: number
}

interface UserResetRow {
  id: number
  username: string
  email: string | null
  reset_token: string | null
  reset_token_expires_at: string | null
  reset_token_sent_at: string | null
}

interface PendingRegistrationRow {
  id: number
  email: string
  first_name: string
  last_name: string
  username: string
  birth_date: string | null
  password_hash: string | null
  // Demande faite avec Google : son identifiant Google, recopié sur le compte à la confirmation.
  google_id: string | null
  confirmation_token: string
  last_sent_at: string
  expires_at: string
  approved_at: string | null
  cgu_accepted_at: string | null
  created_at: string
}

// Inscription sur validation : une demande attend la décision d'un admin (30 jours au plus) ; une fois
// validée, l'email de confirmation part et le lien vaut 24h, comme avant.
export const REQUEST_TTL = "INTERVAL '30 days'"

async function sendConfirmationFor(pending: Pick<PendingRegistrationRow, 'id' | 'email' | 'first_name'>): Promise<void> {
  const confirmationToken = crypto.randomBytes(32).toString('hex')
  await pool.query(
    `UPDATE pending_registrations
     SET confirmation_token = $1, expires_at = NOW() + INTERVAL '24 hours', last_sent_at = NOW(), approved_at = COALESCE(approved_at, NOW())
     WHERE id = $2`,
    [confirmationToken, pending.id]
  )
  const confirmationUrl = `${getFrontendUrl()}/confirmation-email?token=${confirmationToken}&email=${encodeURIComponent(pending.email)}`
  await sendConfirmationEmail(pending.email, pending.first_name, confirmationUrl)
}

// Notification « demande d'inscription » des admins : retirée une fois la demande traitée.
async function clearRegistrationNotifications(email: string): Promise<void> {
  await pool.query(`DELETE FROM notifications WHERE type = 'registration_request' AND meta::json->>'email' = $1`, [email])
}

export function isUniqueViolation(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && (error as { code?: string }).code === '23505'
}

function getFrontendUrl(): string {
  return process.env.FRONTEND_URL || 'https://projet-photo-map.pages.dev'
}

export async function isRegistrationsEnabled(): Promise<boolean> {
  const { rows } = await pool.query<{ value: string }>('SELECT value FROM settings WHERE key = $1', [REGISTRATIONS_ENABLED_KEY])
  if (rows.length === 0) return true
  return rows[0]!.value !== 'false'
}

// Validation des inscriptions par un admin (interrupteur du board admin, routes/settings.ts).
export async function isApprovalRequired(): Promise<boolean> {
  const { rows } = await pool.query<{ value: string }>("SELECT value FROM settings WHERE key = 'registrations_require_approval'")
  return rows[0]?.value !== 'false'
}

// `excludePendingId` : demande d'inscription à ne pas compter (celle qu'un admin est en train de valider,
// qui sinon se trouverait elle-même et passerait pour « déjà prise »).
export async function isUsernameOrEmailTaken(
  username: string,
  email: string,
  excludePendingId?: number
): Promise<'username' | 'email' | null> {
  const { rows: existingUsers } = await pool.query<{ username: string; email: string | null }>(
    'SELECT username, email FROM users WHERE lower(username) = lower($1) OR lower(email) = lower($2)',
    [username, email]
  )
  if (existingUsers.some((u) => u.username.toLowerCase() === username.toLowerCase())) return 'username'
  if (existingUsers.some((u) => u.email?.toLowerCase() === email.toLowerCase())) return 'email'

  const { rows: pending } = await pool.query<{ username: string; email: string }>(
    `SELECT username, email FROM pending_registrations
      WHERE expires_at > NOW() AND (lower(username) = lower($1) OR lower(email) = lower($2)) AND id <> $3`,
    [username, email, excludePendingId ?? -1]
  )
  if (pending.some((p) => p.username.toLowerCase() === username.toLowerCase())) return 'username'
  if (pending.some((p) => p.email.toLowerCase() === email.toLowerCase())) return 'email'

  return null
}

export const authRoutes = {
  login: async (req: AuthRequest, res: Response): Promise<void> => {
    // Le champ s'appelle `username` côté API pour ne pas casser le contrat existant, mais accepte
    // aussi bien un nom d'utilisateur qu'une adresse email (cf. demande utilisateur).
    const { username, password } = req.body

    if (!username || !password) {
      res.status(400).json({ error: 'Username and password required' })
      return
    }

    try {
      const { rows } = await pool.query<UserRow>(
        'SELECT id, username, password_hash, is_admin, token_version FROM users WHERE username = $1 OR lower(email) = lower($1)',
        [username]
      )
      const user = rows[0]

      // Compte créé avec Google, sans mot de passe : on l'indique plutôt qu'un « mot de passe
      // incorrect » incompréhensible (le pseudo est public, rien de nouveau n'est révélé).
      if (user && !user.password_hash) {
        res.status(401).json({ error: 'This account signs in with Google', reason: 'google_account' })
        return
      }
      if (!user || !(await bcrypt.compare(password, user.password_hash!))) {
        res.status(401).json({ error: 'Invalid credentials', reason: 'invalid_credentials' })
        return
      }

      await pool.query('UPDATE users SET last_seen_at = NOW() WHERE id = $1', [user.id])
      const token = generateToken(String(user.id), user.username, user.is_admin, user.token_version ?? 0)
      res.json({
        token,
        user: { id: user.id, username: user.username, isAdmin: user.is_admin }
      })
    } catch (error) {
      res.status(500).json({ error: 'Login failed', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  },

  register: async (req: AuthRequest, res: Response): Promise<void> => {
    // Plus de date de naissance à l'inscription (retirée) : seuls ces champs sont demandés.
    const { email, firstName, lastName, username, password, acceptCgu } = req.body

    if (!(await isRegistrationsEnabled())) {
      res.status(403).json({ error: 'Registrations are currently disabled', reason: 'registrations_disabled' })
      return
    }

    if (!email || !firstName || !lastName || !username || !password) {
      res.status(400).json({ error: 'Missing required fields', reason: 'missing_fields' })
      return
    }
    if (acceptCgu !== true) {
      res.status(400).json({ error: 'Terms of use must be accepted', reason: 'cgu_required' })
      return
    }
    if (typeof email !== 'string' || !EMAIL_PATTERN.test(email.trim())) {
      res.status(400).json({ error: 'Invalid email', reason: 'invalid_email' })
      return
    }
    if (typeof firstName !== 'string' || !firstName.trim() || typeof lastName !== 'string' || !lastName.trim()) {
      res.status(400).json({ error: 'First and last name are required', reason: 'invalid_name' })
      return
    }
    if (!USERNAME_PATTERN.test(username)) {
      res.status(400).json({ error: 'Username must be 3-15 characters (letters, numbers, - or _)', reason: 'invalid_username' })
      return
    }
    if (typeof password !== 'string' || password.length < MIN_PASSWORD_LENGTH || password.length > MAX_PASSWORD_LENGTH) {
      res.status(400).json({ error: `Password must be ${MIN_PASSWORD_LENGTH}-${MAX_PASSWORD_LENGTH} characters`, reason: 'invalid_password' })
      return
    }
    if (!UPPERCASE_PATTERN.test(password)) {
      res.status(400).json({ error: 'Password must contain an uppercase letter', reason: 'invalid_password' })
      return
    }

    const normalizedEmail = email.trim().toLowerCase()

    try {
      await pool.query('DELETE FROM pending_registrations WHERE expires_at < NOW()')
      // Une nouvelle tentative pour le même email écrase toujours une demande précédente (faute de
      // frappe, email jamais reçu) ; les admins ne sont notifiés qu'une fois par email.
      const { rowCount: replaced } = await pool.query('DELETE FROM pending_registrations WHERE lower(email) = $1', [normalizedEmail])

      const taken = await isUsernameOrEmailTaken(username, normalizedEmail)
      if (taken === 'username') {
        res.status(409).json({ error: 'Username already taken', reason: 'username_taken' })
        return
      }
      if (taken === 'email') {
        res.status(409).json({ error: 'Email already used', reason: 'email_taken' })
        return
      }

      const passwordHash = await bcrypt.hash(password, 10)
      // Jeton jamais envoyé tant que la demande n'est pas validée (approved_at NULL) : il en faut un
      // quand même, la colonne est NOT NULL et unique.
      const confirmationToken = crypto.randomBytes(32).toString('hex')

      const { rows: inserted } = await pool.query<{ id: number }>(
        `INSERT INTO pending_registrations
          (email, first_name, last_name, username, birth_date, password_hash, confirmation_token, expires_at, approved_at, cgu_accepted_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, NOW() + ${REQUEST_TTL}, NULL, NOW())
         RETURNING id`,
        [normalizedEmail, firstName.trim(), lastName.trim(), username, null, passwordHash, confirmationToken]
      )

      // Validation désactivée par l'admin : l'email de confirmation part tout de suite (comme avant).
      if (!(await isApprovalRequired())) {
        await sendConfirmationFor({ id: inserted[0]!.id, email: normalizedEmail, first_name: firstName.trim() })
        res.status(201).json({ message: 'Confirmation email sent', email: normalizedEmail, awaitingApproval: false })
        return
      }

      if (!replaced) {
        const { rows: admins } = await pool.query<{ id: number }>('SELECT id FROM users WHERE is_admin = TRUE')
        for (const admin of admins) {
          await notify({
            recipientId: admin.id,
            actorId: null,
            type: 'registration_request',
            meta: { email: normalizedEmail, username, title: `${firstName.trim()} ${lastName.trim()}` }
          })
        }
      }

      res.status(201).json({ message: 'Registration request sent', email: normalizedEmail, awaitingApproval: true })
    } catch (error) {
      res.status(isUniqueViolation(error) ? 409 : 500).json({
        error: isUniqueViolation(error) ? 'Username or email already taken' : 'Registration failed',
        reason: isUniqueViolation(error) ? 'username_taken' : undefined,
        details: error instanceof Error ? error.message : 'Unknown error'
      })
    }
  },

  confirmEmail: async (req: AuthRequest, res: Response): Promise<void> => {
    const { token } = req.body

    if (!token || typeof token !== 'string') {
      res.status(400).json({ error: 'Token required', reason: 'invalid_token' })
      return
    }

    const client = await pool.connect()
    try {
      await client.query('BEGIN')

      const { rows } = await client.query<PendingRegistrationRow>(
        'SELECT * FROM pending_registrations WHERE confirmation_token = $1 FOR UPDATE',
        [token]
      )
      const pending = rows[0]

      if (!pending) {
        await client.query('ROLLBACK')
        res.status(400).json({ error: 'Invalid confirmation link', reason: 'invalid_token' })
        return
      }
      if (new Date(pending.expires_at) < new Date()) {
        await client.query('ROLLBACK')
        res.status(400).json({ error: 'Confirmation link expired', reason: 'expired_token' })
        return
      }
      if (!pending.approved_at) {
        await client.query('ROLLBACK')
        res.status(403).json({ error: 'Registration awaiting approval', reason: 'awaiting_approval' })
        return
      }

      // display_name initialisé au nom d'utilisateur saisi à l'inscription : le formulaire ne
      // demande qu'un seul "nom" à ce stade (perçu comme le pseudo par l'utilisateur), sans ça le
      // profil et la checklist "Complétez votre profil" affichent un pseudo vide juste après
      // inscription alors que rien ne l'a jamais proposé de le renseigner séparément. Reste
      // modifiable ensuite depuis Paramètres → Modifier mon profil.
      const { rows: userRows } = await client.query<UserRow>(
        `INSERT INTO users (username, email, first_name, last_name, birth_date, password_hash, display_name, last_seen_at, cgu_accepted_at, google_id)
         VALUES ($1, $2, $3, $4, $5, $6, $1, NOW(), $7, $8)
         RETURNING id, username, password_hash, is_admin`,
        [pending.username, pending.email, pending.first_name, pending.last_name, pending.birth_date, pending.password_hash, pending.cgu_accepted_at, pending.google_id ?? null]
      )
      const user = userRows[0]!

      await client.query('DELETE FROM pending_registrations WHERE username = $1 OR lower(email) = $2', [pending.username, pending.email])
      await client.query('COMMIT')

      const jwt = generateToken(String(user.id), user.username, user.is_admin)
      res.json({
        token: jwt,
        user: { id: user.id, username: user.username, isAdmin: user.is_admin }
      })
    } catch (error) {
      await client.query('ROLLBACK')
      if (isUniqueViolation(error)) {
        // Deux confirmations concurrentes ont pu passer le check d'unicité de `register`
        // presque simultanément avec le même username/email.
        res.status(409).json({ error: 'Username or email taken in the meantime', reason: 'username_taken_meanwhile' })
        return
      }
      res.status(500).json({ error: 'Confirmation failed', details: error instanceof Error ? error.message : 'Unknown error' })
    } finally {
      client.release()
    }
  },

  resendConfirmation: async (req: AuthRequest, res: Response): Promise<void> => {
    const { email } = req.body

    if (!email || typeof email !== 'string') {
      res.status(400).json({ error: 'Email required', reason: 'missing_fields' })
      return
    }
    const normalizedEmail = email.trim().toLowerCase()

    try {
      const { rows } = await pool.query<PendingRegistrationRow>(
        `SELECT * FROM pending_registrations WHERE lower(email) = $1 AND expires_at > NOW() ORDER BY created_at DESC LIMIT 1`,
        [normalizedEmail]
      )
      const pending = rows[0]

      if (!pending) {
        res.status(404).json({ error: 'No pending registration found for this email', reason: 'not_found' })
        return
      }
      if (!pending.approved_at) {
        res.status(403).json({ error: 'Registration awaiting approval', reason: 'awaiting_approval' })
        return
      }

      const elapsedSeconds = (Date.now() - new Date(pending.last_sent_at).getTime()) / 1000
      if (elapsedSeconds < CONFIRMATION_COOLDOWN_SECONDS) {
        res.status(429).json({
          error: 'Please wait before requesting another email',
          reason: 'cooldown',
          retryAfterSeconds: Math.ceil(CONFIRMATION_COOLDOWN_SECONDS - elapsedSeconds)
        })
        return
      }

      await sendConfirmationFor(pending)

      res.json({ message: 'Confirmation email resent', email: normalizedEmail })
    } catch (error) {
      res.status(500).json({ error: 'Failed to resend confirmation', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  },

  // ─── Demandes d'inscription (board admin) ───
  adminListRegistrationRequests: async (_req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { rows } = await pool.query<PendingRegistrationRow>(
        'SELECT * FROM pending_registrations WHERE approved_at IS NULL AND expires_at > NOW() ORDER BY created_at DESC'
      )
      res.json(
        rows.map((r) => ({
          id: r.id,
          email: r.email,
          firstName: r.first_name,
          lastName: r.last_name,
          username: r.username,
          createdAt: new Date(r.created_at).toISOString()
        }))
      )
    } catch (error) {
      res.status(500).json({ error: 'Failed to list registration requests', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  },

  // Valider : l'email de confirmation part (le compte n'existe qu'une fois le lien cliqué).
  adminApproveRegistrationRequest: async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { rows } = await pool.query<PendingRegistrationRow>(
        'SELECT * FROM pending_registrations WHERE id = $1 AND approved_at IS NULL AND expires_at > NOW()',
        [Number(req.params.id)]
      )
      const pending = rows[0]
      if (!pending) {
        res.status(404).json({ error: 'Registration request not found', reason: 'not_found' })
        return
      }
      const taken = await isUsernameOrEmailTaken(pending.username, pending.email, pending.id)
      if (taken) {
        await pool.query('DELETE FROM pending_registrations WHERE id = $1', [pending.id])
        await clearRegistrationNotifications(pending.email)
        res.status(409).json({ error: 'Username or email already taken', reason: taken === 'email' ? 'email_taken' : 'username_taken' })
        return
      }
      await sendConfirmationFor(pending)
      await clearRegistrationNotifications(pending.email)
      res.json({ success: true, email: pending.email })
    } catch (error) {
      res.status(500).json({ error: 'Failed to approve registration', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  },

  // Refuser : la demande est supprimée, sans email à la personne.
  adminRejectRegistrationRequest: async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { rows } = await pool.query<{ email: string }>(
        'DELETE FROM pending_registrations WHERE id = $1 AND approved_at IS NULL RETURNING email',
        [Number(req.params.id)]
      )
      if (rows[0]) await clearRegistrationNotifications(rows[0].email)
      res.json({ success: true })
    } catch (error) {
      res.status(500).json({ error: 'Failed to reject registration', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  },

  forgotPassword: async (req: AuthRequest, res: Response): Promise<void> => {
    const { identifier } = req.body

    if (!identifier || typeof identifier !== 'string') {
      res.status(400).json({ error: 'Username or email required', reason: 'missing_fields' })
      return
    }

    try {
      const { rows } = await pool.query<UserResetRow>(
        'SELECT id, username, email, reset_token, reset_token_expires_at, reset_token_sent_at FROM users WHERE username = $1 OR lower(email) = lower($1)',
        [identifier]
      )
      const user = rows[0]

      if (!user) {
        res.status(404).json({ error: 'No account found for this username or email', reason: 'identifier_not_found' })
        return
      }
      if (!user.email) {
        // Compte créé sans email (legacy / admin) : aucun moyen de lui envoyer un lien.
        res.status(400).json({ error: 'No email on file for this account', reason: 'no_email_on_file' })
        return
      }

      if (user.reset_token_sent_at) {
        const elapsedSeconds = (Date.now() - new Date(user.reset_token_sent_at).getTime()) / 1000
        if (elapsedSeconds < RESET_COOLDOWN_SECONDS) {
          res.status(429).json({
            error: 'Please wait before requesting another email',
            reason: 'cooldown',
            retryAfterSeconds: Math.ceil(RESET_COOLDOWN_SECONDS - elapsedSeconds)
          })
          return
        }
      }

      const resetToken = crypto.randomBytes(32).toString('hex')
      await pool.query(
        `UPDATE users SET reset_token = $1, reset_token_expires_at = NOW() + INTERVAL '1 hour', reset_token_sent_at = NOW() WHERE id = $2`,
        [resetToken, user.id]
      )

      const resetUrl = `${getFrontendUrl()}/reinitialiser-mot-de-passe?token=${resetToken}`
      await sendPasswordResetEmail(user.email, user.username, resetUrl)

      res.json({ message: 'Password reset email sent' })
    } catch (error) {
      res.status(500).json({ error: 'Failed to send password reset email', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  },

  resetPassword: async (req: AuthRequest, res: Response): Promise<void> => {
    const { token, newPassword } = req.body

    if (!token || typeof token !== 'string') {
      res.status(400).json({ error: 'Token required', reason: 'invalid_reset_token' })
      return
    }
    if (typeof newPassword !== 'string' || newPassword.length < MIN_PASSWORD_LENGTH || newPassword.length > MAX_PASSWORD_LENGTH) {
      res.status(400).json({ error: `Password must be ${MIN_PASSWORD_LENGTH}-${MAX_PASSWORD_LENGTH} characters`, reason: 'invalid_password' })
      return
    }
    if (!UPPERCASE_PATTERN.test(newPassword)) {
      res.status(400).json({ error: 'Password must contain an uppercase letter', reason: 'invalid_password' })
      return
    }

    try {
      const { rows } = await pool.query<UserRow & { reset_token_expires_at: string | null }>(
        'SELECT id, username, password_hash, is_admin, reset_token_expires_at FROM users WHERE reset_token = $1',
        [token]
      )
      const user = rows[0]

      if (!user) {
        res.status(400).json({ error: 'Invalid reset link', reason: 'invalid_reset_token' })
        return
      }
      if (!user.reset_token_expires_at || new Date(user.reset_token_expires_at) < new Date()) {
        res.status(400).json({ error: 'Reset link expired', reason: 'expired_reset_token' })
        return
      }

      const passwordHash = await bcrypt.hash(newPassword, 10)
      await pool.query(
        `UPDATE users SET password_hash = $1, reset_token = NULL, reset_token_expires_at = NULL, last_seen_at = NOW() WHERE id = $2`,
        [passwordHash, user.id]
      )

      // Nouveau mot de passe : toutes les sessions ouvertes sont coupées (un éventuel intrus avec
      // l'ancien mot de passe aussi) ; seule celle-ci repart, avec le nouveau numéro de session.
      const tokenVersion = await bumpTokenVersion(user.id)
      const jwt = generateToken(String(user.id), user.username, user.is_admin, tokenVersion)
      res.json({
        token: jwt,
        user: { id: user.id, username: user.username, isAdmin: user.is_admin }
      })
    } catch (error) {
      res.status(500).json({ error: 'Failed to reset password', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  },

  checkUsername: async (req: AuthRequest, res: Response): Promise<void> => {
    const username = typeof req.query.username === 'string' ? req.query.username : ''

    if (!USERNAME_PATTERN.test(username)) {
      res.status(400).json({ error: 'Invalid username', reason: 'invalid_username' })
      return
    }

    try {
      const { rows: userRows } = await pool.query('SELECT 1 FROM users WHERE lower(username) = lower($1)', [username])
      if (userRows.length > 0) {
        res.json({ available: false })
        return
      }
      const { rows: pendingRows } = await pool.query(
        "SELECT 1 FROM pending_registrations WHERE expires_at > NOW() AND lower(username) = lower($1)",
        [username]
      )
      res.json({ available: pendingRows.length === 0 })
    } catch (error) {
      res.status(500).json({ error: 'Failed to check username', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  },

  me: async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { rows } = await pool.query<{
        id: number
        username: string
        is_admin: boolean
        challenge_opt_out: boolean
        has_password: boolean
        has_google: boolean
      }>(
        `UPDATE users SET last_seen_at = NOW(), app_opened_at = CASE WHEN $2 THEN NOW() ELSE app_opened_at END WHERE id = $1
         RETURNING id, username, is_admin, challenge_opt_out, password_hash IS NOT NULL AS has_password, google_id IS NOT NULL AS has_google`,
        // `app=1` : ouverte depuis l'app installée (écran d'accueil), cf. board admin.
        [req.userId, req.query.app === '1']
      )
      const user = rows[0]

      if (!user) {
        res.status(404).json({ error: 'User not found' })
        return
      }

      // Nombre de photos en vitrine : l'interface désactive "Afficher sur mon profil" une fois la
      // limite atteinte (MAX_FEATURED_PHOTOS, imposée côté serveur dans modifyPhotoMeta).
      const { rows: featuredRows } = await pool.query<{ count: string }>(
        'SELECT COUNT(*) FROM photos WHERE user_id = $1 AND "isDisplayedOnHomePage" = TRUE',
        [user.id]
      )

      res.json({
        id: user.id,
        username: user.username,
        isAdmin: user.is_admin,
        challengeOptOut: user.challenge_opt_out,
        featuredPhotoCount: Number(featuredRows[0]?.count ?? 0),
        // Compte créé avec Google sans mot de passe : « Créer un mot de passe », suppression confirmée
        // par le pseudo (cf. changePassword, users.deleteMe).
        hasPassword: user.has_password,
        hasGoogle: user.has_google
      })
    } catch (error) {
      res.status(500).json({ error: 'Failed to load user', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  },

  changePassword: async (req: AuthRequest, res: Response): Promise<void> => {
    const { currentPassword, newPassword } = req.body

    if (typeof newPassword !== 'string' || !newPassword) {
      res.status(400).json({ error: 'Current and new password required', reason: 'missing_fields' })
      return
    }
    if (newPassword.length < MIN_PASSWORD_LENGTH || newPassword.length > MAX_PASSWORD_LENGTH) {
      res.status(400).json({ error: `Password must be at least ${MIN_PASSWORD_LENGTH} characters`, reason: 'invalid_password' })
      return
    }

    try {
      const { rows } = await pool.query<{ password_hash: string | null; username: string; is_admin: boolean }>(
        'SELECT password_hash, username, is_admin FROM users WHERE id = $1',
        [req.userId]
      )
      const user = rows[0]
      if (!user) {
        res.status(401).json({ error: 'Current password is incorrect', reason: 'invalid_credentials' })
        return
      }
      // Compte créé avec Google, sans mot de passe : il en crée un (session déjà ouverte, pas de
      // « mot de passe actuel » à vérifier). Sinon, l'actuel est exigé.
      if (user.password_hash && !(typeof currentPassword === 'string' && (await bcrypt.compare(currentPassword, user.password_hash)))) {
        res.status(401).json({ error: 'Current password is incorrect', reason: 'invalid_credentials' })
        return
      }

      const newHash = await bcrypt.hash(newPassword, 10)
      await pool.query('UPDATE users SET password_hash = $1 WHERE id = $2', [newHash, req.userId])
      // Déconnecte les autres appareils ; l'appareil en cours reçoit un nouveau jeton.
      const tokenVersion = await bumpTokenVersion(req.userId!)
      res.json({ success: true, token: generateToken(String(req.userId), user.username, user.is_admin, tokenVersion) })
    } catch (error) {
      res.status(500).json({ error: 'Failed to change password', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  }
}
