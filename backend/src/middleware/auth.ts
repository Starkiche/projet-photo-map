import jwt from 'jsonwebtoken'
import type { Request, Response, NextFunction } from 'express'

export interface AuthRequest extends Request {
  userId?: string
  username?: string
  isAdmin?: boolean
}

interface TokenPayload {
  userId: string
  username: string
  isAdmin: boolean
}

function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET
  if (!secret) throw new Error('JWT_SECRET environment variable is required')
  return secret
}

export const verifyToken = (req: AuthRequest, res: Response, next: NextFunction): void => {
  const token = req.headers.authorization?.split(' ')[1]

  if (!token) {
    res.status(401).json({ error: 'No token provided' })
    return
  }

  try {
    const decoded = jwt.verify(token, getJwtSecret()) as TokenPayload
    req.userId = decoded.userId
    req.username = decoded.username
    req.isAdmin = decoded.isAdmin
    next()
  } catch {
    res.status(401).json({ error: 'Invalid token' })
  }
}

export const requireAdmin = (req: AuthRequest, res: Response, next: NextFunction): void => {
  verifyToken(req, res, () => {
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
export const optionalAuth = (req: AuthRequest, _res: Response, next: NextFunction): void => {
  const token = req.headers.authorization?.split(' ')[1]
  if (!token) {
    next()
    return
  }

  try {
    const decoded = jwt.verify(token, getJwtSecret()) as TokenPayload
    req.userId = decoded.userId
    req.username = decoded.username
    req.isAdmin = decoded.isAdmin
  } catch {
    // Token invalide/expiré : on continue en tant qu'anonyme plutôt que de bloquer.
  }
  next()
}

export const generateToken = (userId: string, username: string, isAdmin: boolean): string => {
  const payload: TokenPayload = { userId, username, isAdmin }
  return jwt.sign(payload, getJwtSecret(), {
    expiresIn: process.env.JWT_EXPIRATION || '7d'
  } as jwt.SignOptions)
}
