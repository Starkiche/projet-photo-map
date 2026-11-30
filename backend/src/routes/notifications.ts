import type { Response } from 'express'
import pool from '../db.js'
import type { AuthRequest } from '../middleware/auth.js'
import { currentUserId } from '../lib/ownership.js'
import { NOTIFICATION_TARGET_FOLDER_SQL, NOTIFICATION_TARGET_TITLE_SQL, notificationWantedSql } from '../lib/notificationQuery.js'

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

// Filtres de la liste (« Social », « Partages », « Défi ») : mêmes familles que les réglages des
// notifications sur le téléphone (pushCategoryOf, lib/pushText.ts), « Social » regroupant
// abonnements, j'aime et commentaires. Le reste (compte, admin) n'apparaît que dans « Toutes ».
const CATEGORY_SQL: Record<string, string> = {
  social: `n.type IN ('follow', 'follow_request', 'like', 'comment')`,
  shared: `(starts_with(n.type, 'album_') OR starts_with(n.type, 'shared_') OR starts_with(n.type, 'trip_') OR n.type = 'address_list_item_removed')`,
  challenge: `n.type = 'award_unlocked'`
}

// `targetFolder` : les pages d'album se routent par `folder`, pas par id — résolu ici pour que le
// clic sur une notif comment/like navigue directement vers le bon album (via la photo pour un
// like/commentaire sur une photo, puisque les photos n'ont pas de page dédiée, seulement l'album).
// `before` (id de la dernière notification déjà reçue) : page suivante (« Voir plus »).
const notificationsQuery = (categorySql: string | undefined, withBefore: boolean) => `
  SELECT
    n.id, n.actor_id, u.username AS actor_username, u.display_name AS actor_display_name, u.avatar_url AS actor_avatar_url,
    n.type, n.target_type, n.target_id,
    ${NOTIFICATION_TARGET_TITLE_SQL} AS target_title,
    ${NOTIFICATION_TARGET_FOLDER_SQL} AS target_folder,
    n.read_at, n.created_at, n.meta
  FROM notifications n
  LEFT JOIN users u ON u.id = n.actor_id
  WHERE n.recipient_id = $1
    AND ${notificationWantedSql()}
    ${categorySql ? `AND ${categorySql}` : ''}
    ${withBefore ? 'AND (n.created_at, n.id) < (SELECT created_at, id FROM notifications WHERE id = $3 AND recipient_id = $1)' : ''}
  ORDER BY n.created_at DESC, n.id DESC
  LIMIT $2
`

export const notificationsRoutes = {
  list: async (req: AuthRequest, res: Response): Promise<void> => {
    const userId = currentUserId(req)
    const limit = Math.min(Math.max(Number(req.query.limit) || 20, 1), 100)
    const category = req.query.category
    const categorySql = typeof category === 'string' && Object.prototype.hasOwnProperty.call(CATEGORY_SQL, category) ? CATEGORY_SQL[category] : undefined
    const before = Number(req.query.before) || 0
    try {
      const params: (number | null)[] = [userId, limit]
      if (before) params.push(before)
      const { rows } = await pool.query<NotificationRow>(notificationsQuery(categorySql, !!before), params)
      res.json(rows.map(rowToNotification))
    } catch (error) {
      res.status(500).json({ error: 'Failed to load notifications', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  },

  unreadCount: async (req: AuthRequest, res: Response): Promise<void> => {
    const userId = currentUserId(req)
    try {
      const { rows } = await pool.query<{ count: string }>(
        `SELECT COUNT(*) FROM notifications n WHERE n.recipient_id = $1 AND n.read_at IS NULL AND ${notificationWantedSql()}`,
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

  // Personnes masquées (bouton « … » d'une notification) : plus aucune notification de leur part,
  // ni dans la cloche ni sur le téléphone. Liste et réactivation dans Paramètres › Notifications.
  listMutes: async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { rows } = await pool.query<{ username: string; display_name: string | null; avatar_url: string | null }>(
        `SELECT u.username, u.display_name, u.avatar_url
         FROM notification_mutes m JOIN users u ON u.id = m.muted_user_id
         WHERE m.user_id = $1
         ORDER BY m.created_at DESC`,
        [currentUserId(req)]
      )
      res.json(rows.map((r) => ({ username: r.username, displayName: r.display_name ?? undefined, avatarUrl: r.avatar_url ?? undefined })))
    } catch (error) {
      res.status(500).json({ error: 'Failed to load muted users', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  },

  mute: async (req: AuthRequest, res: Response): Promise<void> => {
    const userId = currentUserId(req)
    try {
      const { rows } = await pool.query<{ id: number }>('SELECT id FROM users WHERE username = $1', [req.params.username])
      const mutedId = rows[0]?.id
      if (!mutedId || mutedId === userId) {
        res.status(404).json({ error: 'User not found' })
        return
      }
      await pool.query(
        'INSERT INTO notification_mutes (user_id, muted_user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
        [userId, mutedId]
      )
      res.json({ success: true })
    } catch (error) {
      res.status(500).json({ error: 'Failed to mute user', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  },

  unmute: async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      await pool.query(
        'DELETE FROM notification_mutes WHERE user_id = $1 AND muted_user_id = (SELECT id FROM users WHERE username = $2)',
        [currentUserId(req), req.params.username]
      )
      res.json({ success: true })
    } catch (error) {
      res.status(500).json({ error: 'Failed to unmute user', details: error instanceof Error ? error.message : 'Unknown error' })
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
