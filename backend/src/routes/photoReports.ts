import type { Response } from 'express'
import pool from '../db.js'
import type { AuthRequest } from '../middleware/auth.js'
import { currentUserId } from '../lib/ownership.js'
import { visiblePhotoSql } from '../lib/photoVisibility.js'
import { notify } from '../lib/sharedAlbums.js'
import { deletePhotoById } from './voyages.js'

// Motifs de signalement acceptés (libellés côté frontend, services/photoReportsService.ts).
export const PHOTO_REPORT_REASONS = ['inappropriate', 'violence', 'copyright', 'privacy', 'spam', 'other'] as const
type PhotoReportReason = (typeof PHOTO_REPORT_REASONS)[number]
const MAX_COMMENT_LENGTH = 500

const isReason = (value: unknown): value is PhotoReportReason =>
  typeof value === 'string' && (PHOTO_REPORT_REASONS as readonly string[]).includes(value)

// Notifications « photo signalée » des admins : retirées une fois le signalement traité.
async function clearReportNotifications(photoId: number): Promise<void> {
  await pool.query(`DELETE FROM notifications WHERE type = 'photo_report' AND target_type = 'photo' AND target_id = $1`, [photoId])
}

interface ReportRow {
  photo_id: number
  photo_title: string
  thumb: string
  url: string
  folder: string
  album_title: string | null
  owner_username: string | null
  reporter_username: string | null
  reason: string
  comment: string | null
  created_at: string
}

export const photoReportsRoutes = {
  // Signaler une photo visible par l'utilisateur (pas la sienne). Un seul signalement par personne
  // et par photo : un second envoi met simplement à jour le motif.
  create: async (req: AuthRequest, res: Response): Promise<void> => {
    const userId = currentUserId(req)
    const photoId = Number(req.params.id)
    const { reason, comment } = req.body as { reason?: unknown; comment?: unknown }
    if (!Number.isInteger(photoId) || !isReason(reason)) {
      res.status(400).json({ error: 'Invalid report' })
      return
    }
    const cleanComment = typeof comment === 'string' && comment.trim() ? comment.trim().slice(0, MAX_COMMENT_LENGTH) : null
    try {
      const { rows } = await pool.query<{ user_id: number | null }>(
        `SELECT p.user_id FROM photos p JOIN voyages v ON v.folder = p.voyage_folder
          WHERE p.id = $1 AND ${visiblePhotoSql('p', 'v', '$2')}`,
        [photoId, userId]
      )
      if (!rows[0]) {
        res.status(404).json({ error: 'Photo not found' })
        return
      }
      if (rows[0].user_id === userId) {
        res.status(400).json({ error: 'Cannot report your own photo' })
        return
      }
      const { rows: inserted } = await pool.query<{ inserted: boolean }>(
        `INSERT INTO photo_reports (photo_id, reporter_id, reason, comment) VALUES ($1, $2, $3, $4)
         ON CONFLICT (photo_id, reporter_id) DO UPDATE SET reason = EXCLUDED.reason, comment = EXCLUDED.comment
         RETURNING (xmax = 0) AS inserted`,
        [photoId, userId, reason, cleanComment]
      )
      // Admins prévenus au premier signalement de cette photo seulement (pas une notif par personne).
      if (inserted[0]?.inserted) {
        const { rows: countRows } = await pool.query<{ count: string }>('SELECT COUNT(*) FROM photo_reports WHERE photo_id = $1', [photoId])
        if (Number(countRows[0]?.count) === 1) {
          const { rows: admins } = await pool.query<{ id: number }>('SELECT id FROM users WHERE is_admin = TRUE')
          for (const admin of admins) {
            await notify({ recipientId: admin.id, actorId: userId, type: 'photo_report', targetType: 'photo', targetId: photoId })
          }
        }
      }
      res.status(201).json({ success: true })
    } catch (error) {
      res.status(500).json({ error: 'Failed to report photo', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  },

  // Board admin : photos signalées, la plus signalée d'abord, avec le détail de chaque signalement.
  adminList: async (_req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { rows } = await pool.query<ReportRow>(
        `SELECT p.id AS photo_id, p.title AS photo_title, p.thumb, p.url, p.voyage_folder AS folder,
                v.title AS album_title, owner.username AS owner_username, reporter.username AS reporter_username,
                r.reason, r.comment, r.created_at
           FROM photo_reports r
           JOIN photos p ON p.id = r.photo_id
           LEFT JOIN voyages v ON v.folder = p.voyage_folder
           LEFT JOIN users owner ON owner.id = p.user_id
           LEFT JOIN users reporter ON reporter.id = r.reporter_id
          ORDER BY r.created_at DESC`
      )
      const byPhoto = new Map<number, {
        photoId: number
        title: string
        thumb: string
        folder: string
        albumTitle: string
        ownerUsername: string | null
        reports: { reporterUsername: string | null; reason: string; comment: string | null; createdAt: string }[]
      }>()
      for (const row of rows) {
        let entry = byPhoto.get(row.photo_id)
        if (!entry) {
          entry = {
            photoId: row.photo_id,
            title: row.photo_title,
            thumb: row.thumb || row.url,
            folder: row.folder,
            albumTitle: row.album_title ?? row.folder,
            ownerUsername: row.owner_username,
            reports: []
          }
          byPhoto.set(row.photo_id, entry)
        }
        entry.reports.push({ reporterUsername: row.reporter_username, reason: row.reason, comment: row.comment, createdAt: row.created_at })
      }
      res.json([...byPhoto.values()].sort((a, b) => b.reports.length - a.reports.length))
    } catch (error) {
      res.status(500).json({ error: 'Failed to load photo reports', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  },

  // Classer sans suite : les signalements de la photo sont effacés, la photo reste.
  adminDismiss: async (req: AuthRequest, res: Response): Promise<void> => {
    const photoId = Number(req.params.photoId)
    try {
      await pool.query('DELETE FROM photo_reports WHERE photo_id = $1', [photoId])
      await clearReportNotifications(photoId)
      res.json({ success: true })
    } catch (error) {
      res.status(500).json({ error: 'Failed to dismiss reports', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  },

  // Supprimer la photo signalée (ses signalements partent avec elle) et prévenir son propriétaire —
  // sans auteur d'action : la notification vient « d'un administrateur », pas d'un compte nommé.
  adminDeletePhoto: async (req: AuthRequest, res: Response): Promise<void> => {
    const photoId = Number(req.params.photoId)
    try {
      const { rows } = await pool.query<{ user_id: number | null; voyage_id: number | null; album_title: string | null }>(
        `SELECT p.user_id, v.id AS voyage_id, v.title AS album_title
           FROM photos p LEFT JOIN voyages v ON v.folder = p.voyage_folder WHERE p.id = $1`,
        [photoId]
      )
      if (!rows[0]) {
        res.status(404).json({ error: 'Photo not found' })
        return
      }
      await deletePhotoById(photoId)
      await clearReportNotifications(photoId)
      const { user_id: ownerId, voyage_id: voyageId, album_title: albumTitle } = rows[0]
      if (ownerId !== null) {
        await notify({
          recipientId: ownerId,
          actorId: null,
          type: 'photo_removed_by_admin',
          targetType: voyageId !== null ? 'voyage' : undefined,
          targetId: voyageId ?? undefined,
          meta: { title: albumTitle }
        })
      }
      res.json({ success: true })
    } catch (error) {
      res.status(500).json({ error: 'Failed to delete reported photo', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  }
}
