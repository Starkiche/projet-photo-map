import type { NextFunction, Request, Response } from 'express'

// Réponses d'erreur serveur (5xx) : beaucoup de routes renvoient le message technique de l'erreur
// (`details`, ou glissé dans `error`), qui peut révéler la structure de la base ou du code. Il est
// journalisé côté serveur, et le navigateur ne reçoit qu'un message générique (plus `reason` si la
// route en donne une, pour l'affichage côté frontend).
export const hideServerErrorDetails = (req: Request, res: Response, next: NextFunction): void => {
  const json = res.json.bind(res)
  res.json = (body?: unknown) => {
    if (res.statusCode >= 500 && body && typeof body === 'object') {
      const { reason } = body as { reason?: unknown }
      console.error(`[${res.statusCode}] ${req.method} ${req.originalUrl}`, body)
      return json({ error: 'Erreur interne du serveur', ...(typeof reason === 'string' && { reason }) })
    }
    return json(body)
  }
  next()
}
