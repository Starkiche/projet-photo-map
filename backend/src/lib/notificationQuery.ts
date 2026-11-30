// Titre et dossier de la cible d'une notification (alias `n` = table notifications), communs à la
// cloche (routes/notifications.ts) et aux notifications sur le téléphone (lib/push.ts).
export const NOTIFICATION_TARGET_TITLE_SQL = `
    CASE
      WHEN n.target_type = 'voyage' THEN (SELECT title FROM voyages WHERE id = n.target_id)
      WHEN n.target_type = 'photo' THEN (SELECT title FROM photos WHERE id = n.target_id)
      WHEN n.target_type = 'list' THEN (SELECT title FROM address_lists WHERE id = n.target_id)
      WHEN n.target_type = 'address' THEN (SELECT title FROM addresses WHERE id = n.target_id)
      WHEN n.target_type = 'trip_plan' THEN (SELECT title FROM trip_plans WHERE id = n.target_id)
      ELSE NULL
    END`

export const NOTIFICATION_TARGET_FOLDER_SQL = `
    CASE
      WHEN n.target_type = 'voyage' THEN (SELECT folder FROM voyages WHERE id = n.target_id)
      WHEN n.target_type = 'photo' THEN (SELECT voyage_folder FROM photos WHERE id = n.target_id)
      ELSE NULL
    END`

// Catégorie d'une notification (alias `n` par défaut), en SQL : la même que pushCategoryOf
// (lib/pushText.ts), à modifier aux deux endroits.
export const notificationCategorySql = (n = 'n') => `
    CASE
      WHEN ${n}.type IN ('follow', 'follow_request') THEN 'follows'
      WHEN ${n}.type = 'like' THEN 'likes'
      WHEN ${n}.type = 'comment' THEN 'comments'
      WHEN starts_with(${n}.type, 'album_') OR starts_with(${n}.type, 'shared_') OR starts_with(${n}.type, 'trip_')
        OR ${n}.type = 'address_list_item_removed' THEN 'shared'
      WHEN ${n}.type = 'award_unlocked' THEN 'challenge'
      WHEN ${n}.type IN ('registration_request', 'photo_report') THEN 'admin'
      ELSE 'account'
    END`

// Notification que son destinataire veut recevoir (alias `n` par défaut) : une seule règle pour la
// cloche, son compteur, le téléphone et la pastille de l'app (routes/notifications.ts, lib/push.ts) —
// jamais sur l'un sans l'autre.
//  - catégorie activée dans Paramètres › Notifications (users.push_prefs, absente = activée) ;
//  - auteur pas masqué (notification_mutes, bouton « … » d'une notification), sauf pour les
//    notifications d'administration ;
//  - les demandes de suivi passent toujours : elles ne se traitent que depuis la notification.
export const notificationWantedSql = (n = 'n') => `
    (${n}.type = 'follow_request' OR (
      COALESCE((SELECT (p.push_prefs ->> (${notificationCategorySql(n)}))::boolean FROM users p WHERE p.id = ${n}.recipient_id), TRUE)
      AND (
        ${n}.actor_id IS NULL
        OR ${n}.type IN ('registration_request', 'photo_report')
        OR NOT EXISTS (SELECT 1 FROM notification_mutes m WHERE m.user_id = ${n}.recipient_id AND m.muted_user_id = ${n}.actor_id)
      )
    ))`
