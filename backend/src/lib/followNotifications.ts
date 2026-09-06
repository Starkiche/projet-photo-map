import pool from '../db.js'
import { writeNotification, type NotificationType } from './notifications.js'

type FollowNotificationPrefColumn = 'notifyNewVoyage' | 'notifyNewAddressList' | 'notifyNewAddress'

// Diffuse une notification à tous les abonnés d'un utilisateur ayant explicitement activé cette
// catégorie sur son profil (bouton cloche, cf. FollowNotificationBell.vue) — comportement opt-in,
// par défaut personne n'est notifié (colonnes `follows."notify*"` toutes à FALSE). Un échec isolé
// (destinataire donné) n'empêche pas les autres : `writeNotification` avale déjà ses propres
// erreurs.
export async function notifyFollowersOfNewContent(
  ownerId: number,
  type: Extract<NotificationType, 'new_voyage' | 'new_address_list' | 'new_address'>,
  targetType: 'voyage' | 'list' | 'address',
  targetId: number,
  prefColumn: FollowNotificationPrefColumn
): Promise<void> {
  const { rows } = await pool.query<{ follower_id: number }>(
    `SELECT follower_id FROM follows WHERE followed_id = $1 AND "${prefColumn}" = true`,
    [ownerId]
  )
  for (const row of rows) {
    await writeNotification({ recipientId: row.follower_id, actorId: ownerId, type, targetType, targetId })
  }
}
