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
