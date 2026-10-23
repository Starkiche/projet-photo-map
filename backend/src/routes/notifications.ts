import type { Response } from 'express'
import pool from '../db.js'
import type { AuthRequest } from '../middleware/auth.js'
import { currentUserId } from '../lib/ownership.js'

interface NotificationRow {
  id: number
  actor_id: number | null
  actor_username: string | null
  actor_display_name: string | null
  actor_avatar_url: string | null
  type: string
  target_type: string | null
  target_id: number | null
  target_title: string | null
  target_folder: string | null
  read_at: string | null
  created_at: string
  meta: string | null
}

function rowToNotification(row: NotificationRow) {
  return {
    id: row.id,
    actor: row.actor_id
      ? {
          username: row.actor_username,
          displayName: row.actor_display_name ?? undefined,
          avatarUrl: row.actor_avatar_url ?? undefined
        }
      : undefined,
    type: row.type,
    targetType: row.target_type ?? undefined,
    targetId: row.target_id ?? undefined,
    // Titre figé (album supprimé) en repli du titre résolu.
    targetTitle: row.target_title ?? (row.meta ? JSON.parse(row.meta).title : undefined) ?? undefined,
    meta: row.meta ? JSON.parse(row.meta) : undefined,
    targetFolder: row.target_folder ?? undefined,
    read: row.read_at !== null,
    createdAt: row.created_at
  }
}

// `targetFolder` : les pages d'album se routent par `folder`, pas par id — résolu ici pour que le
// clic sur une notif comment/like navigue directement vers le bon album (via la photo pour un
// like/commentaire sur une photo, puisque les photos n'ont pas de page dédiée, seulement l'album).
const NOTIFICATIONS_QUERY = `
  SELECT
    n.id, n.actor_id, u.username AS actor_username, u.display_name AS actor_display_name, u.avatar_url AS actor_avatar_url,
    n.type, n.target_type, n.target_id,
    CASE
      WHEN n.target_type = 'voyage' THEN (SELECT title FROM voyages WHERE id = n.target_id)
      WHEN n.target_type = 'photo' THEN (SELECT title FROM photos WHERE id = n.target_id)
      WHEN n.target_type = 'list' THEN (SELECT title FROM address_lists WHERE id = n.target_id)
      WHEN n.target_type = 'address' THEN (SELECT title FROM addresses WHERE id = n.target_id)
      WHEN n.target_type = 'trip_plan' THEN (SELECT title FROM trip_plans WHERE id = n.target_id)
      ELSE NULL
    END AS target_title,
    CASE
      WHEN n.target_type = 'voyage' THEN (SELECT folder FROM voyages WHERE id = n.target_id)
      WHEN n.target_type = 'photo' THEN (SELECT voyage_folder FROM photos WHERE id = n.target_id)
      ELSE NULL
    END AS target_folder,
    n.read_at, n.created_at, n.meta
  FROM notifications n
  LEFT JOIN users u ON u.id = n.actor_id
  WHERE n.recipient_id = $1
  ORDER BY n.created_at DESC
  LIMIT $2
`

export const notificationsRoutes = {
  list: async (req: AuthRequest, res: Response): Promise<void> => {
    const userId = currentUserId(req)
    const limit = Math.min(Math.max(Number(req.query.limit) || 20, 1), 100)
    try {
      const { rows } = await pool.query<NotificationRow>(NOTIFICATIONS_QUERY, [userId, limit])
      res.json(rows.map(rowToNotification))
    } catch (error) {
      res.status(500).json({ error: 'Failed to load notifications', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  },

  unreadCount: async (req: AuthRequest, res: Response): Promise<void> => {
    const userId = currentUserId(req)
    try {
      const { rows } = await pool.query<{ count: string }>(
        'SELECT COUNT(*) FROM notifications WHERE recipient_id = $1 AND read_at IS NULL',
        [userId]
      )
      res.json({ count: Number(rows[0]?.count ?? 0) })
    } catch (error) {
      res.status(500).json({ error: 'Failed to load unread count', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  },

  markRead: async (req: AuthRequest, res: Response): Promise<void> => {
    const userId = currentUserId(req)
    const { id } = req.params
    try {
      await pool.query(
        'UPDATE notifications SET read_at = NOW() WHERE id = $1 AND recipient_id = $2 AND read_at IS NULL',
        [Number(id), userId]
      )
      res.json({ success: true })
    } catch (error) {
      res.status(500).json({ error: 'Failed to mark notification read', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  },

  markAllRead: async (req: AuthRequest, res: Response): Promise<void> => {
    const userId = currentUserId(req)
    try {
      await pool.query('UPDATE notifications SET read_at = NOW() WHERE recipient_id = $1 AND read_at IS NULL', [userId])
      res.json({ success: true })
    } catch (error) {
      res.status(500).json({ error: 'Failed to mark notifications read', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  },

  remove: async (req: AuthRequest, res: Response): Promise<void> => {
    const userId = currentUserId(req)
    const { id } = req.params
    try {
      await pool.query('DELETE FROM notifications WHERE id = $1 AND recipient_id = $2', [Number(id), userId])
      res.json({ success: true })
    } catch (error) {
      res.status(500).json({ error: 'Failed to delete notification', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  },

  removeAll: async (req: AuthRequest, res: Response): Promise<void> => {
    const userId = currentUserId(req)
    try {
      await pool.query('DELETE FROM notifications WHERE recipient_id = $1', [userId])
      res.json({ success: true })
    } catch (error) {
      res.status(500).json({ error: 'Failed to delete notifications', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  }
}
