import type { Response } from 'express'
import { OAuth2Client } from 'google-auth-library'
import pool from '../db.js'
import type { AuthRequest } from '../middleware/auth.js'
import { generateToken, signScopedToken, verifyScopedToken } from '../middleware/auth.js'
import { notify } from '../lib/sharedAlbums.js'
import {
  isApprovalRequired,
  isRegistrationsEnabled,
  isUniqueViolation,
  isUsernameOrEmailTaken,
  REQUEST_TTL,
  USERNAME_PATTERN
} from './auth.js'

// Connexion / inscription avec Google (bouton « Continuer avec Google », Google Identity Services).
// Le navigateur reçoit de Google un jeton d'identité signé (`credential`) ; on vérifie ici sa
// signature, son destinataire (notre ID client, GOOGLE_CLIENT_ID) et que l'email est vérifié par
// Google. Puis : compte déjà relié à ce Google → connexion ; compte existant avec le même email →
// relié automatiquement, puis connexion ; sinon → inscription, après une étape « pseudo + CGU »
// (POST /api/auth/google/register), soumise aux mêmes règles que l'inscription classique
// (inscriptions fermées, inscriptions sur validation d'un admin).

const SIGNUP_SCOPE = 'google-signup'
const SIGNUP_TTL = '30m'

interface GoogleIdentity {
  googleId: string
  email: string
  firstName: string
  lastName: string
}

interface GoogleSignup extends GoogleIdentity {
  kind: typeof SIGNUP_SCOPE
}

const client = new OAuth2Client()

// Jeton Google valide pour notre application et email vérifié : l'identité, sinon null.
async function verifyGoogleCredential(credential: string): Promise<GoogleIdentity | null> {
  const clientId = process.env.GOOGLE_CLIENT_ID
  if (!clientId) throw new GoogleNotConfiguredError()
  try {
    const ticket = await client.verifyIdToken({ idToken: credential, audience: clientId })
    const payload = ticket.getPayload()
    if (!payload?.sub || !payload.email || payload.email_verified !== true) return null
    return {
      googleId: payload.sub,
      email: payload.email.trim().toLowerCase(),
      firstName: (payload.given_name ?? '').trim(),
      lastName: (payload.family_name ?? '').trim()
    }
  } catch {
    return null
  }
}

interface SessionUserRow {
  id: number
  username: string
  is_admin: boolean
  token_version: number
}

const sessionResponse = (user: SessionUserRow) => ({
  token: generateToken(String(user.id), user.username, user.is_admin, user.token_version ?? 0),
  user: { id: user.id, username: user.username, isAdmin: user.is_admin }
})

// Pseudo déjà pris par un compte ou une inscription en cours.
async function isUsernameTaken(username: string): Promise<boolean> {
  const { rows } = await pool.query(
    `SELECT 1 FROM users WHERE lower(username) = lower($1)
     UNION ALL SELECT 1 FROM pending_registrations WHERE expires_at > NOW() AND lower(username) = lower($1)
     LIMIT 1`,
    [username]
  )
  return rows.length > 0
}

// Pseudo proposé à partir de l'email (« jean.dupont@… » → « jeandupont »), libre et au bon format.
async function suggestUsername(email: string): Promise<string> {
  let base = email.split('@')[0]!.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 15)
  if (base.length < 3) base = `${base}photo`.slice(0, 15)
  for (let i = 0; i < 20; i++) {
    const suffix = i === 0 ? '' : String(Math.floor(Math.random() * 900) + 100)
    const candidate = `${base.slice(0, 15 - suffix.length)}${suffix}`
    if (!(await isUsernameTaken(candidate))) return candidate
  }
  return ''
}

const handlers = {
  // POST /api/auth/google { credential }
  // → { token, user } (connecté) ou { needsProfile: true, signupToken, email, firstName, lastName, suggestedUsername }
  login: async (req: AuthRequest, res: Response): Promise<void> => {
    const { credential } = req.body as { credential?: unknown }
    if (typeof credential !== 'string' || !credential) {
      res.status(400).json({ error: 'Google credential required', reason: 'invalid_google_token' })
      return
    }
    const identity = await verifyGoogleCredential(credential)
    if (!identity) {
      res.status(401).json({ error: 'Invalid Google sign-in', reason: 'invalid_google_token' })
      return
    }

    const { rows: linked } = await pool.query<SessionUserRow>(
      'SELECT id, username, is_admin, token_version FROM users WHERE google_id = $1',
      [identity.googleId]
    )
    let user = linked[0]
    if (!user) {
      // Même email qu'un compte existant (vérifié par Google) : on relie ce compte à Google.
      const { rows: byEmail } = await pool.query<SessionUserRow>(
        `UPDATE users SET google_id = $1 WHERE lower(email) = $2 AND google_id IS NULL
         RETURNING id, username, is_admin, token_version`,
        [identity.googleId, identity.email]
      )
      user = byEmail[0]
    }
    if (user) {
      await pool.query('UPDATE users SET last_seen_at = NOW() WHERE id = $1', [user.id])
      res.json(sessionResponse(user))
      return
    }

    // Nouveau : inscription, après le choix du pseudo et l'acceptation des CGU.
    if (!(await isRegistrationsEnabled())) {
      res.status(403).json({ error: 'Registrations are currently disabled', reason: 'registrations_disabled' })
      return
    }
    const signupToken = signScopedToken({ kind: SIGNUP_SCOPE, ...identity } satisfies GoogleSignup, SIGNUP_SCOPE, SIGNUP_TTL)
    res.json({
      needsProfile: true,
      signupToken,
      email: identity.email,
      firstName: identity.firstName,
      lastName: identity.lastName,
      suggestedUsername: await suggestUsername(identity.email)
    })
  },

  // POST /api/auth/google/register { signupToken, username, acceptCgu }
  // → { token, user } (compte créé) ou { awaitingApproval: true, email } (inscriptions sur validation).
  register: async (req: AuthRequest, res: Response): Promise<void> => {
    const { signupToken, username, acceptCgu } = req.body as { signupToken?: unknown; username?: unknown; acceptCgu?: unknown }
    const signup = typeof signupToken === 'string' ? verifyScopedToken<GoogleSignup>(signupToken, SIGNUP_SCOPE) : null
    if (!signup || signup.kind !== SIGNUP_SCOPE) {
      res.status(401).json({ error: 'Google sign-up expired, please try again', reason: 'invalid_google_token' })
      return
    }
    if (acceptCgu !== true) {
      res.status(400).json({ error: 'Terms of use must be accepted', reason: 'cgu_required' })
      return
    }
    if (typeof username !== 'string' || !USERNAME_PATTERN.test(username)) {
      res.status(400).json({ error: 'Username must be 3-15 characters (letters, numbers, - or _)', reason: 'invalid_username' })
      return
    }
    if (!(await isRegistrationsEnabled())) {
      res.status(403).json({ error: 'Registrations are currently disabled', reason: 'registrations_disabled' })
      return
    }

    // Prénom / nom : ceux de Google (les comptes Google sans nom de famille gardent un champ vide
    // modifiable ensuite dans « Modifier mon profil »).
    const firstName = signup.firstName || username
    const lastName = signup.lastName

    try {
      await pool.query('DELETE FROM pending_registrations WHERE expires_at < NOW()')
      // Nouvelle tentative pour le même email : remplace la demande précédente ; les admins ne sont
      // notifiés qu'une fois par email (comme l'inscription classique).
      const { rowCount: replaced } = await pool.query('DELETE FROM pending_registrations WHERE lower(email) = $1', [signup.email])
      const taken = await isUsernameOrEmailTaken(username, signup.email)
      if (taken === 'username') {
        res.status(409).json({ error: 'Username already taken', reason: 'username_taken' })
        return
      }
      if (taken === 'email') {
        res.status(409).json({ error: 'Email already used', reason: 'email_taken' })
        return
      }

      // Inscriptions sur validation : demande en attente, comme une inscription classique (email de
      // confirmation envoyé une fois la demande acceptée, cf. adminApproveRegistrationRequest).
      if (await isApprovalRequired()) {
        await pool.query(
          `INSERT INTO pending_registrations
            (email, first_name, last_name, username, password_hash, google_id, confirmation_token, expires_at, approved_at, cgu_accepted_at)
           VALUES ($1, $2, $3, $4, NULL, $5, md5(random()::text || clock_timestamp()::text), NOW() + ${REQUEST_TTL}, NULL, NOW())`,
          [signup.email, firstName, lastName, username, signup.googleId]
        )
        const { rows: admins } = replaced
          ? { rows: [] }
          : await pool.query<{ id: number }>('SELECT id FROM users WHERE is_admin = TRUE')
        for (const admin of admins) {
          await notify({
            recipientId: admin.id,
            actorId: null,
            type: 'registration_request',
            meta: { email: signup.email, username, title: `${firstName} ${lastName}`.trim() }
          })
        }
        res.status(201).json({ awaitingApproval: true, email: signup.email })
        return
      }

      // Email déjà vérifié par Google : compte créé et connecté tout de suite, sans mot de passe.
      const { rows } = await pool.query<SessionUserRow>(
        `INSERT INTO users (username, email, first_name, last_name, password_hash, google_id, display_name, last_seen_at, cgu_accepted_at)
         VALUES ($1, $2, $3, $4, NULL, $5, $1, NOW(), NOW())
         RETURNING id, username, is_admin, token_version`,
        [username, signup.email, firstName, lastName, signup.googleId]
      )
      res.status(201).json(sessionResponse(rows[0]!))
    } catch (error) {
      if (isUniqueViolation(error)) {
        res.status(409).json({ error: 'Username or email already taken', reason: 'username_taken' })
        return
      }
      res.status(500).json({ error: 'Google sign-up failed', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  }
}

// Serveur sans GOOGLE_CLIENT_ID (variable d'environnement oubliée) : connexion Google indisponible.
class GoogleNotConfiguredError extends Error {
  constructor() {
    super('GOOGLE_CLIENT_ID is not configured')
  }
}

// Express 4 ne rattrape pas les erreurs des routes async : sans ce filet, une erreur imprévue (base
// indisponible, ID client absent…) laissait la requête sans réponse — et pouvait arrêter le serveur.
const safe =
  (handler: (req: AuthRequest, res: Response) => Promise<void>) =>
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      await handler(req, res)
    } catch (error) {
      console.error('[google-auth]', error)
      if (res.headersSent) return
      if (error instanceof GoogleNotConfiguredError) {
        res.status(503).json({ error: 'Google sign-in is not configured', reason: 'google_not_configured' })
        return
      }
      res.status(500).json({ error: 'Google sign-in failed', reason: 'google_failed' })
    }
  }

export const googleAuthRoutes = {
  login: safe(handlers.login),
  register: safe(handlers.register)
}
