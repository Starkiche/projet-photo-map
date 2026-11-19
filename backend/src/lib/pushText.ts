// Notifications sur le téléphone (lib/push.ts) : texte affiché et catégorie de réglage de chaque
// notification. Les textes reprennent ceux de la cloche (src/components/app/NotificationRow.vue) :
// un type ajouté ou un texte changé là-bas l'est aussi ici.

export interface PushNotificationSource {
  type: string
  targetType: string | null
  targetTitle: string | null
  actorName: string | null
  meta: Record<string, unknown> | null
}

// Catégories réglables dans Paramètres › Notifications (SettingsNotifications.vue). Toutes activées
// par défaut ; `admin` ne concerne que les administrateurs.
export const PUSH_CATEGORIES = ['follows', 'likes', 'comments', 'followed_content', 'shared', 'challenge', 'account', 'admin'] as const
export type PushCategory = (typeof PUSH_CATEGORIES)[number]
export type PushPrefs = Record<PushCategory, boolean>

export function pushCategoryOf(type: string): PushCategory {
  if (type === 'follow' || type === 'follow_request') return 'follows'
  if (type === 'like') return 'likes'
  if (type === 'comment') return 'comments'
  if (type === 'new_voyage' || type === 'new_address_list' || type === 'new_address') return 'followed_content'
  if (type.startsWith('album_') || type.startsWith('shared_') || type.startsWith('trip_') || type === 'address_list_item_removed') {
    return 'shared'
  }
  if (type === 'challenge_photo' || type === 'award_unlocked') return 'challenge'
  if (type === 'registration_request' || type === 'photo_report') return 'admin'
  return 'account'
}

// Préférences enregistrées (users.push_prefs, NULL tant que rien n'a été changé) complétées par
// les valeurs par défaut.
export function resolvePushPrefs(stored: unknown): PushPrefs {
  const saved = stored && typeof stored === 'object' ? (stored as Record<string, unknown>) : {}
  return Object.fromEntries(PUSH_CATEGORIES.map((c) => [c, saved[c] !== false])) as PushPrefs
}

const AWARD_TIERS: Record<string, string> = { bronze: 'bronze', silver: 'argent', gold: 'or' }

const formatDay = (iso: unknown) =>
  iso ? new Date(String(iso)).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', timeZone: 'Europe/Paris' }) : ''

export function pushText(n: PushNotificationSource): string {
  const name = n.actorName || "Quelqu'un"
  const meta = n.meta ?? {}
  const title = n.targetTitle ? ` « ${n.targetTitle} »` : ''
  switch (n.type) {
    case 'follow':
      return `${name} vous suit désormais.`
    case 'follow_request':
      return `${name} souhaite vous suivre.`
    case 'like':
      return n.targetType === 'photo' ? `${name} a aimé votre photo.` : `${name} a aimé votre album${title}.`
    case 'comment':
      return n.targetType === 'photo' ? `${name} a commenté votre photo.` : `${name} a commenté votre album${title}.`
    case 'new_voyage':
      return `${name} a publié un nouvel album${title}.`
    case 'new_address_list':
      return `${name} a créé une nouvelle liste d'adresses${title}.`
    case 'new_address':
      return `${name} a ajouté une nouvelle adresse${title}.`
    case 'trip_invite':
      return `${name} vous invite au voyage${title}. Ouvrez-le pour accepter ou refuser.`
    case 'trip_invite_accepted':
      return `${name} a rejoint votre voyage${title}.`
    case 'trip_invite_declined':
      return `${name} a refusé votre invitation au voyage${title}.`
    case 'trip_member_left':
      return `${name} a quitté votre voyage${title}.`
    case 'album_invite':
      return `${name} vous invite à ajouter vos photos à l'album${title}.`
    case 'album_invite_joined':
      return `Vous avez rejoint l'album${title} de ${name}.`
    case 'album_invite_declined':
      return `Vous avez refusé l'invitation de ${name} à l'album${title}.`
    case 'album_invite_accepted':
      return `${name} a rejoint votre album${title}.`
    case 'album_member_left':
      return `${name} a quitté votre album${title}.`
    case 'album_member_removed':
      return `${name} vous a retiré de l'album${title} : vos photos de cet album ont été supprimées.`
    case 'shared_photos_added': {
      const count = Number(meta.count ?? 0)
      return `${name} a ajouté ${count} photo${count > 1 ? 's' : ''} à l'album${title}.`
    }
    case 'shared_album_deleted':
      return `L'album partagé${title} a été supprimé par son créateur, avec toutes ses photos.`
    case 'challenge_photo':
      return 'Une de vos photos est dans le défi du jour ! Saurez-vous la retrouver ?'
    case 'premium_ended':
      return meta.deletionAt
        ? `Votre offre Premium est terminée. Vous dépassez les 10 Go gratuits : vos photos les plus récentes seront supprimées le ${formatDay(meta.deletionAt)}.`
        : 'Votre offre Premium est terminée. Vos photos sont conservées.'
    case 'premium_reminder':
      return `Rappel : vos photos les plus récentes seront supprimées le ${formatDay(meta.deletionAt)} si vous dépassez toujours les 10 Go gratuits.`
    case 'premium_cleanup': {
      const count = Number(meta.deletedCount ?? 0)
      return `${count} photo${count > 1 ? 's ont été supprimées' : ' a été supprimée'} de vos albums les plus récents pour repasser sous les 10 Go gratuits.`
    }
    case 'award_unlocked': {
      const label = String(meta.label ?? '')
      const tier = meta.tier ? ` (${AWARD_TIERS[String(meta.tier)] ?? meta.tier})` : ''
      return meta.kind === 'achievement' ? `Nouveau succès débloqué : « ${label} » 🏆` : `Nouveau badge débloqué : « ${label} »${tier} 🎉`
    }
    case 'address_list_item_removed':
      return `${name} a retiré votre adresse${meta.addressTitle ? ` « ${meta.addressTitle} »` : ''} de la liste${title}.`
    case 'registration_request': {
      const who = meta.title ? `${meta.title} (${meta.email})` : String(meta.email ?? "Quelqu'un")
      return `Demande d'inscription : ${who} souhaite créer un compte${meta.username ? ` (@${meta.username})` : ''}.`
    }
    case 'photo_report':
      return `${name} a signalé une photo. À traiter dans le board admin.`
    case 'photo_removed_by_admin':
      return `Un administrateur a supprimé une de vos photos de l'album${title}, suite à un signalement.`
    default:
      return 'Vous avez une nouvelle notification.'
  }
}
