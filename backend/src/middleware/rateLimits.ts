import type { Request, Response } from 'express'
import { ipKeyGenerator, rateLimit, type Options } from 'express-rate-limit'

// Limites de tentatives sur les routes d'authentification (devinette de mots de passe, listes
// d'identifiants volés ailleurs, envois d'emails en rafale). Compteurs en mémoire : un seul serveur.
// Réponse 429 au format des autres erreurs d'auth (`reason` traduite côté frontend, délai en secondes).

const MINUTE = 60 * 1000

const tooMany = (req: Request, res: Response, _next: unknown, options: Options) => {
  const resetTime = (req as Request & { rateLimit?: { resetTime?: Date } }).rateLimit?.resetTime
  const retryAfterSeconds = resetTime ? Math.max(1, Math.ceil((resetTime.getTime() - Date.now()) / 1000)) : options.windowMs / 1000
  res.status(429).json({ error: 'Too many attempts', reason: 'too_many_attempts', retryAfterSeconds })
}

const common = { standardHeaders: 'draft-7', legacyHeaders: false, handler: tooMany } as const

// Connexion, par adresse IP : 30 échecs / 15 min (les connexions réussies ne comptent pas).
export const loginIpLimiter = rateLimit({ ...common, windowMs: 15 * MINUTE, limit: 30, skipSuccessfulRequests: true })

// Connexion, par compte visé (pseudo ou email, quelle que soit l'IP) : 8 échecs / 15 min. Freine une
// attaque répartie sur beaucoup d'IP ; revers assumé : quelqu'un peut bloquer la connexion d'un compte
// 15 minutes en se trompant exprès.
export const loginAccountLimiter = rateLimit({
  ...common,
  windowMs: 15 * MINUTE,
  limit: 8,
  skipSuccessfulRequests: true,
  keyGenerator: (req) => {
    const identifier = typeof req.body?.username === 'string' ? req.body.username.trim().toLowerCase() : ''
    return identifier ? `account:${identifier}` : `ip:${ipKeyGenerator(req.ip ?? '')}`
  }
})

// Inscription : 10 demandes / heure par IP.
export const registerLimiter = rateLimit({ ...common, windowMs: 60 * MINUTE, limit: 10 })

// Mot de passe oublié, réinitialisation, renvoi de l'email de confirmation : 10 / 15 min par IP.
export const emailFlowLimiter = rateLimit({ ...common, windowMs: 15 * MINUTE, limit: 10 })

// Disponibilité d'un pseudo (tapé au clavier, un appel par pause) : 60 / minute par IP.
export const checkUsernameLimiter = rateLimit({ ...common, windowMs: MINUTE, limit: 60 })
