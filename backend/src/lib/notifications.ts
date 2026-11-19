import pool from '../db.js'
import { pushNotificationInBackground } from './push.js'

export type NotificationType =
  | 'follow'
  | 'follow_request'
  | 'like'
  | 'comment'
  | 'new_voyage'
  | 'new_address_list'
  | 'new_address'
  | 'challenge_photo'

interface WriteNotificationArgs {
  recipientId: number
  actorId: number
  type: NotificationType
  targetType?: 'voyage' | 'photo' | 'user' | 'address' | 'list'
  targetId?: number
}

// Effet de bord non-bloquant : une notification qui échoue à s'écrire ne doit jamais faire
// échouer l'action principale (follow, like, commentaire...) qui la déclenche.
export async function writeNotification(args: WriteNotificationArgs): Promise<void> {
  if (args.actorId === args.recipientId) return
  try {
    const { rows } = await pool.query<{ id: number }>(
      `INSERT INTO notifications (recipient_id, actor_id, type, target_type, target_id)
       VALUES ($1, $2, $3, $4, $5) RETURNING id`,
      [args.recipientId, args.actorId, args.type, args.targetType ?? null, args.targetId ?? null]
    )
    pushNotificationInBackground(rows[0]?.id)
  } catch (error) {
    console.error('[Notifications] ⚠️ Failed to write notification:', error)
  }
}
