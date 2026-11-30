import webpush from 'web-push'
import pool from '../db.js'
import { NOTIFICATION_TARGET_TITLE_SQL, notificationWantedSql } from './notificationQuery.js'
import { pushText } from './pushText.js'

// Notifications sur le téléphone (Web Push) : chaque notification de la cloche est aussi envoyée aux
// appareils où son destinataire les a activées (Paramètres › Notifications), selon ses réglages par
// catégorie. Reçues par le service worker du site (public/sw.js), même app fermée.
//
// Clés VAPID (identité du serveur auprès des services de push de Google, Apple, Mozilla) : générées
// une fois avec `npx web-push generate-vapid-keys`, dans VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY. Sans
// elles, rien n'est envoyé et l'option n'est pas proposée. Les changer désabonne tous les appareils.

const PUBLIC_KEY = process.env.VAPID_PUBLIC_KEY
const PRIVATE_KEY = process.env.VAPID_PRIVATE_KEY
const enabled = !!(PUBLIC_KEY && PRIVATE_KEY)
if (enabled) webpush.setVapidDetails(process.env.VAPID_SUBJECT || 'https://www.photomap.fr', PUBLIC_KEY!, PRIVATE_KEY!)

export const pushPublicKey = (): string | null => (enabled ? PUBLIC_KEY! : null)

export interface PushPayload {
  title: string
  body: string
  // Page ouverte au toucher de la notification.
  url: string
  // Même tag = la nouvelle notification remplace l'ancienne au lieu de s'empiler.
  tag?: string
  // Pastille sur l'icône de l'app (notifications non lues).
  unread?: number
}

interface SubscriptionRow {
  id: number
  endpoint: string
  p256dh: string
  auth: string
}

// Envoi à tous les appareils d'un utilisateur. Abonnement expiré ou révoqué (404 / 410) : supprimé.
export async function sendPushToUser(userId: number, payload: PushPayload): Promise<number> {
  if (!enabled) return 0
  const { rows } = await pool.query<SubscriptionRow>('SELECT id, endpoint, p256dh, auth FROM push_subscriptions WHERE user_id = $1', [userId])
  let sent = 0
  await Promise.all(
    rows.map(async (sub) => {
      try {
        await webpush.sendNotification({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, JSON.stringify(payload), {
          TTL: 24 * 3600
        })
        sent++
      } catch (error) {
        const status = (error as { statusCode?: number }).statusCode
        if (status === 404 || status === 410) {
          await pool.query('DELETE FROM push_subscriptions WHERE id = $1', [sub.id]).catch(() => undefined)
        } else {
          console.error('[Push] ⚠️ Envoi impossible:', status ?? error)
        }
      }
    })
  )
  return sent
}

interface NotificationPushRow {
  recipient_id: number
  type: string
  target_type: string | null
  target_title: string | null
  actor_name: string | null
  meta: string | null
  unread: string
}

async function pushNotification(notificationId: number): Promise<void> {
  const { rows } = await pool.query<NotificationPushRow>(
    `SELECT n.recipient_id, n.type, n.target_type, n.meta,
       ${NOTIFICATION_TARGET_TITLE_SQL} AS target_title,
       COALESCE(NULLIF(a.display_name, ''), a.username) AS actor_name,
       (SELECT COUNT(*) FROM notifications u WHERE u.recipient_id = n.recipient_id AND u.read_at IS NULL AND ${notificationWantedSql('u')}) AS unread
     FROM notifications n
     JOIN users r ON r.id = n.recipient_id
     LEFT JOIN users a ON a.id = n.actor_id
     WHERE n.id = $1
       AND EXISTS (SELECT 1 FROM push_subscriptions s WHERE s.user_id = n.recipient_id)
       -- Mêmes règles que la cloche : réglages par catégorie et personnes masquées.
       AND ${notificationWantedSql()}`,
    [notificationId]
  )
  const row = rows[0]
  if (!row) return
  const meta = row.meta ? (JSON.parse(row.meta) as Record<string, unknown>) : null
  const body = pushText({
    type: row.type,
    targetType: row.target_type,
    // Titre figé (album supprimé) en repli du titre résolu, comme dans la cloche.
    targetTitle: row.target_title ?? (typeof meta?.title === 'string' ? meta.title : null),
    actorName: row.actor_name,
    meta
  })
  await sendPushToUser(row.recipient_id, {
    title: 'PhotoMap',
    body,
    url: `/notification/${notificationId}`,
    tag: `notif-${notificationId}`,
    unread: Number(row.unread)
  })
}

// Appelé juste après l'écriture d'une notification : envoi en arrière-plan, sans jamais retarder ni
// faire échouer l'action qui l'a déclenchée.
export function pushNotificationInBackground(notificationId: number | undefined): void {
  if (!enabled || !notificationId) return
  pushNotification(notificationId).catch((error) => console.error('[Push] ⚠️ Notification non envoyée:', error))
}
