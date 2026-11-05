import type { Response } from 'express'
import pool from '../db.js'
import { currentUserId } from '../lib/ownership.js'
import { canViewAlbumContent } from '../lib/sharedAlbums.js'
import type { AuthRequest } from '../middleware/auth.js'

// Vues et téléchargements d'une photo (affichés dans le visualiseur) :
// - une vue = un utilisateur connecté qui ouvre la photo, comptée au plus une fois par jour et par
//   personne (table photo_views) ; le propriétaire ne compte pas ;
// - un téléchargement = un clic sur « Télécharger » (route download-link), hors propriétaire.

export interface IPhotoStats {
  views: number
  downloads: number
}

async function photoOwnerAndStats(photoId: number): Promise<{ user_id: number | null; views: number; downloads: number } | undefined> {
  const { rows } = await pool.query<{ user_id: number | null; views: number; downloads: number }>(
    'SELECT user_id, view_count AS views, download_count AS downloads FROM photos WHERE id = $1',
    [photoId]
  )
  return rows[0]
}

// Téléchargement par quelqu'un d'autre que le propriétaire : +1 (erreur ignorée — le téléchargement
// lui-même ne doit jamais échouer à cause du compteur).
export async function recordPhotoDownload(photoId: number, userId: number | null | undefined): Promise<void> {
  try {
    await pool.query(
      'UPDATE photos SET download_count = download_count + 1 WHERE id = $1 AND user_id IS DISTINCT FROM $2',
      [photoId, userId ?? null]
    )
  } catch {
    // compteur seulement
  }
}

export const photoStatsRoutes = {
  // POST /api/photos/:id/views : enregistre la vue (si elle compte) et renvoie les compteurs.
  recordView: async (req: AuthRequest, res: Response): Promise<void> => {
    const photoId = Number(req.params.id)
    const userId = currentUserId(req)
    if (!Number.isInteger(photoId) || !userId) {
      res.status(400).json({ error: 'Invalid photo id' })
      return
    }
    try {
      const photo = await photoOwnerAndStats(photoId)
      if (!photo || !(await canViewAlbumContent('photo', photoId, req))) {
        res.status(404).json({ error: 'Photo not found' })
        return
      }
      let views = Number(photo.views)
      if (photo.user_id !== userId) {
        const { rows: inserted } = await pool.query(
          `INSERT INTO photo_views (photo_id, user_id, viewed_on) VALUES ($1, $2, CURRENT_DATE)
           ON CONFLICT DO NOTHING RETURNING photo_id`,
          [photoId, userId]
        )
        if (inserted.length) {
          const { rows } = await pool.query<{ views: number }>(
            'UPDATE photos SET view_count = view_count + 1 WHERE id = $1 RETURNING view_count AS views',
            [photoId]
          )
          views = Number(rows[0]?.views ?? views + 1)
        }
      }
      const stats: IPhotoStats = { views, downloads: Number(photo.downloads) }
      res.json(stats)
    } catch (error) {
      res.status(500).json({ error: 'Failed to record view', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  }
}
