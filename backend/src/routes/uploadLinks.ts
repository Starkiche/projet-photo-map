// Envoi de photos depuis un téléphone via un QR code, sans s'y connecter.
//
// Le propriétaire (sur PC, connecté) demande un lien d'envoi pour un de ses albums : un jeton signé
// (portée dédiée, jamais accepté comme session — cf. signScopedToken), valable UPLOAD_LINK_TTL, qui ne
// permet QUE d'ajouter des photos à CET album. Le téléphone ouvre /envoi/<jeton> et envoie ses
// photos à PUT /api/upload-links/:token/photos et ses vidéos (préparées sur le téléphone) à
// …/videos : les mêmes routes d'ajout que depuis l'album (voyagesRoutes.addPhotosToVoyage /
// addVideoToVoyage), exécutées au nom de l'auteur du lien — mêmes règles (500 photos et vidéos par
// album, 1 000 en Premium ; durée des vidéos selon l'offre ; quota de stockage).
import type { NextFunction, Response } from 'express'
import pool from '../db.js'
import { signScopedToken, verifyScopedToken, type AuthRequest } from '../middleware/auth.js'
import { currentUserId } from '../lib/ownership.js'
import { albumPhotoLimit, getMembership, isContributor } from '../lib/sharedAlbums.js'
import { getPlanLimits } from '../lib/plans.js'

const UPLOAD_LINK_SCOPE = 'album-upload'
const UPLOAD_LINK_TTL = '30m'

interface UploadLinkClaims {
  voyageId?: number
  userId?: number
  exp?: number
}

// Jeton valide + album toujours existant, et son auteur toujours créateur ou membre de l'album
// (album partagé : un membre peut aussi envoyer ses photos depuis son téléphone).
const resolveLink = async (token: string) => {
  const claims = verifyScopedToken<UploadLinkClaims>(token, UPLOAD_LINK_SCOPE)
  if (!claims?.voyageId || !claims.userId) return null
  const { rows } = await pool.query<{ id: number; title: string; folder: string; user_id: number | null; is_shared: boolean }>(
    'SELECT id, title, folder, user_id, is_shared FROM voyages WHERE id = $1',
    [claims.voyageId]
  )
  const voyage = rows[0]
  if (!voyage) return null
  if (voyage.user_id !== claims.userId && (await getMembership(voyage.id, claims.userId)) !== 'accepted') return null
  return { voyage, userId: claims.userId, expiresAt: claims.exp ? new Date(claims.exp * 1000).toISOString() : null }
}

export const uploadLinksRoutes = {
  // Propriétaire connecté : nouveau lien d'envoi pour son album.
  create: async (req: AuthRequest, res: Response): Promise<void> => {
    const voyageId = Number(req.params.voyageId)
    const { rows } = await pool.query<{ id: number; folder: string; user_id: number | null; visibility: string; is_shared: boolean }>(
      'SELECT id, folder, user_id, visibility, is_shared FROM voyages WHERE id = $1',
      [voyageId]
    )
    if (!rows[0] || !(await isContributor(rows[0], req))) {
      res.status(404).json({ error: 'Album introuvable' })
      return
    }
    const token = signScopedToken({ voyageId, userId: currentUserId(req) }, UPLOAD_LINK_SCOPE, UPLOAD_LINK_TTL)
    const claims = verifyScopedToken<UploadLinkClaims>(token, UPLOAD_LINK_SCOPE)
    res.json({ token, expiresAt: claims?.exp ? new Date(claims.exp * 1000).toISOString() : null })
  },

  // Page d'envoi du téléphone : album visé, photos déjà présentes, fin de validité.
  info: async (req: AuthRequest, res: Response): Promise<void> => {
    const link = await resolveLink(String(req.params.token))
    if (!link) {
      res.status(410).json({ error: "Ce lien d'envoi n'est plus valable", reason: 'expired_link' })
      return
    }
    const { rows } = await pool.query<{ count: string }>('SELECT COUNT(*) FROM photos WHERE voyage_folder = $1', [link.voyage.folder])
    res.json({
      title: link.voyage.title,
      photoCount: Number(rows[0]?.count ?? 0),
      maxPhotos: await albumPhotoLimit(link.voyage),
      // Durée maximale des vidéos (offre de l'auteur du lien), pour les préparer sur le téléphone.
      videoMaxSeconds: (await getPlanLimits(link.userId)).videoMaxSeconds,
      expiresAt: link.expiresAt
    })
  },

  // Avant la réception des fichiers : jeton vérifié, puis la requête est traitée au nom du
  // propriétaire de l'album, comme un ajout depuis l'album lui-même.
  authorizeUpload: async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
    const link = await resolveLink(String(req.params.token))
    if (!link) {
      res.status(410).json({ error: "Ce lien d'envoi n'est plus valable", reason: 'expired_link' })
      return
    }
    req.userId = String(link.userId)
    req.isAdmin = false
    req.params.voyageId = String(link.voyage.id)
    next()
  }
}
