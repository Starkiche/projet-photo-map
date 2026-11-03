import jwt from 'jsonwebtoken'
import type { Request, Response, NextFunction } from 'express'
import pool from '../db.js'

export interface AuthRequest extends Request {
  userId?: string
  username?: string
  isAdmin?: boolean
}

interface TokenPayload {
  userId: string
  username: string
  isAdmin: boolean
  // Numéro de session du compte (users.token_version) au moment de la connexion. Absent des jetons
  // émis avant son ajout : vaut 0.
  tv?: number
}

function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET
  if (!secret) throw new Error('JWT_SECRET environment variable is required')
  return secret
}

// --- Session revérifiée en base à chaque requête : le jeton signé ne suffit plus. Le compte doit
// encore exister, et son numéro de session (`token_version`) être celui du jeton — il augmente quand
// le mot de passe change (cf. bumpTokenVersion), ce qui coupe toutes les sessions ouvertes. Le statut
// admin et le pseudo viennent de la base, pas du jeton : retirer les droits admin en base prend effet
// tout de suite (à SESSION_CACHE_MS près). ---
interface SessionRow {
  username: string
  isAdmin: boolean
  tokenVersion: number
}

const SESSION_CACHE_MS = 30_000
const sessionCache = new Map<string, { row: SessionRow | null; at: number }>()

async function loadSession(userId: string): Promise<SessionRow | null> {
  const cached = sessionCache.get(userId)
  if (cached && Date.now() - cached.at < SESSION_CACHE_MS) return cached.row
  const { rows } = await pool.query<{ username: string; is_admin: boolean; token_version: number }>(
    'SELECT username, is_admin, token_version FROM users WHERE id = $1',
    [userId]
  )
  const row = rows[0] ? { username: rows[0].username, isAdmin: rows[0].is_admin, tokenVersion: rows[0].token_version ?? 0 } : null
  sessionCache.set(userId, { row, at: Date.now() })
  return row
}

// À appeler après un changement qui touche la session d'un compte (mot de passe, suppression…).
export const forgetSession = (userId: string | number): void => {
  sessionCache.delete(String(userId))
}

// Coupe toutes les sessions ouvertes du compte ; renvoie le nouveau numéro de session (à mettre dans
// le jeton qu'on lui redonne, s'il reste connecté sur l'appareil en cours).
export async function bumpTokenVersion(userId: string | number): Promise<number> {
  const { rows } = await pool.query<{ token_version: number }>(
    'UPDATE users SET token_version = token_version + 1 WHERE id = $1 RETURNING token_version',
    [userId]
  )
  forgetSession(userId)
  return rows[0]?.token_version ?? 0
}

// Jeton signé et session encore valide : renvoie l'identité à jour, sinon null.
async function authenticate(token: string): Promise<{ userId: string; username: string; isAdmin: boolean } | null> {
  let decoded: TokenPayload
  try {
    decoded = jwt.verify(token, getJwtSecret()) as TokenPayload
  } catch {
    return null
  }
  const session = await loadSession(decoded.userId)
  if (!session || session.tokenVersion !== (decoded.tv ?? 0)) return null
  return { userId: decoded.userId, username: session.username, isAdmin: session.isAdmin }
}

export const verifyToken = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  const token = req.headers.authorization?.split(' ')[1]

  if (!token) {
    res.status(401).json({ error: 'No token provided' })
    return
  }

  let identity: Awaited<ReturnType<typeof authenticate>>
  try {
    identity = await authenticate(token)
  } catch {
    res.status(503).json({ error: 'Authentication unavailable' })
    return
  }
  if (!identity) {
    res.status(401).json({ error: 'Invalid token' })
    return
  }
  req.userId = identity.userId
  req.username = identity.username
  req.isAdmin = identity.isAdmin
  next()
}

export const requireAdmin = (req: AuthRequest, res: Response, next: NextFunction): void => {
  void verifyToken(req, res, () => {
    if (!req.isAdmin) {
      res.status(403).json({ error: 'Admin access required' })
      return
    }
    next()
  })
}

// Décode le token s'il est présent, mais n'exige pas d'authentification.
// Utilisé sur les routes de lecture publiques qui doivent quand même
// distinguer "visiteur anonyme" de "propriétaire du contenu".
export const optionalAuth = async (req: AuthRequest, _res: Response, next: NextFunction): Promise<void> => {
  const token = req.headers.authorization?.split(' ')[1]
  if (token) {
    // Token invalide, expiré ou session coupée : on continue en tant qu'anonyme plutôt que de bloquer.
    const identity = await authenticate(token).catch(() => null)
    if (identity) {
      req.userId = identity.userId
      req.username = identity.username
      req.isAdmin = identity.isAdmin
    }
  }
  next()
}

export const generateToken = (userId: string, username: string, isAdmin: boolean, tokenVersion = 0): string => {
  const payload: TokenPayload = { userId, username, isAdmin, tv: tokenVersion }
  return jwt.sign(payload, getJwtSecret(), {
    expiresIn: process.env.JWT_EXPIRATION || '7d'
  } as jwt.SignOptions)
}

// Jetons à usage unique et de courte durée (ex. lien de téléchargement du ZIP d'un album, que le
// navigateur ouvre sans pouvoir y joindre l'en-tête Authorization). Signés avec un secret dérivé
// propre à leur usage (`scope`) : jamais acceptés comme jeton de session par verifyToken, et un
// jeton de session n'est jamais accepté ici.
const scopedSecret = (scope: string) => `${getJwtSecret()}:${scope}`

export const signScopedToken = (payload: Record<string, unknown>, scope: string, expiresIn: string): string =>
  jwt.sign(payload, scopedSecret(scope), { expiresIn } as jwt.SignOptions)

export const verifyScopedToken = <T>(token: string, scope: string): T | null => {
  try {
    return jwt.verify(token, scopedSecret(scope)) as T
  } catch {
    return null
  }
}
