import type { PushCategory } from '@/services/pushService'

// Catégorie d'une notification : la même que côté serveur (pushCategoryOf, backend/src/lib/pushText.ts),
// à modifier aux deux endroits. Les réglages de Paramètres › Notifications valent pour la cloche et
// le téléphone à la fois.
export const notificationCategoryOf = (type: string): PushCategory => {
  if (type === 'follow' || type === 'follow_request') return 'follows'
  if (type === 'like') return 'likes'
  if (type === 'comment') return 'comments'
  if (type.startsWith('album_') || type.startsWith('shared_') || type.startsWith('trip_') || type === 'address_list_item_removed') {
    return 'shared'
  }
  if (type === 'award_unlocked') return 'challenge'
  if (type === 'registration_request' || type === 'photo_report') return 'admin'
  return 'account'
}

// Libellé du menu « … » d'une notification : « Ne plus recevoir <…> ».
export const NOTIFICATION_CATEGORY_MUTE_LABELS: Record<PushCategory, string> = {
  follows: 'les nouveaux abonnés',
  likes: 'les j’aime',
  comments: 'les commentaires',
  shared: 'les albums partagés et voyages',
  challenge: 'le défi et les badges',
  account: 'les notifications de mon compte',
  admin: 'les notifications d’administration'
}

// Notifications d'administration : l'auteur (qui signale, qui demande un compte) ne se masque pas.
export const isAdminNotification = (type: string): boolean => notificationCategoryOf(type) === 'admin'
