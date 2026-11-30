import axios from 'axios'

export type NotificationType =
  | 'follow'
  | 'follow_request'
  | 'like'
  | 'comment'
  // Albums partagés (backend/src/routes/sharedAlbums.ts).
  | 'album_invite'
  // Invitation à laquelle on a répondu (depuis la notification ou depuis l'album).
  | 'album_invite_joined'
  | 'album_invite_declined'
  | 'album_invite_accepted'
  | 'album_member_left'
  | 'album_member_removed'
  | 'shared_album_deleted'
  // Fin de l'offre Premium (backend/src/lib/plans.ts, sans auteur d'action).
  | 'premium_ended'
  | 'premium_reminder'
  | 'premium_cleanup'
  // Adresse retirée d'une liste d'adresses par son créateur (meta.addressTitle).
  | 'address_list_item_removed'
  // Plans de voyage (meta.title, meta.slug) : invitation, réponse, départ.
  | 'trip_invite'
  | 'trip_invite_accepted'
  | 'trip_invite_declined'
  | 'trip_member_left'
  // Nouveau badge (palier bronze / argent / or) ou succès du Défi (backend/src/lib/awards.ts)
  | 'award_unlocked'
  // Admins : quelqu'un demande à créer un compte (meta.email, meta.username, meta.title = prénom nom).
  | 'registration_request'
  // Admins : une photo vient d'être signalée pour la première fois (cible : la photo).
  | 'photo_report'
  // Photo de l'utilisateur supprimée par un admin après signalement (sans auteur, meta.title = album).
  | 'photo_removed_by_admin'
  // Message libre envoyé par un admin depuis le board (meta.message), anonyme : sans auteur.
  | 'admin_message'

export interface NotificationActor {
  username: string
  displayName?: string
  avatarUrl?: string
}

export interface Notification {
  id: number
  actor?: NotificationActor
  type: NotificationType
  targetType?: 'voyage' | 'photo' | 'list' | 'address' | 'trip_plan'
  targetId?: number
  targetTitle?: string
  targetFolder?: string
  // Texte figé côté serveur : titre d'un album supprimé, nombre de photos supprimées…
  meta?: {
    title?: string
    deletionAt?: string
    deletedCount?: number
    addressTitle?: string
    slug?: string
    // award_unlocked
    kind?: 'badge' | 'achievement'
    label?: string
    tier?: 'bronze' | 'silver' | 'gold'
    // registration_request
    email?: string
    username?: string
    // admin_message
    message?: string
  }
  read: boolean
  createdAt: string
}

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001/api'

// Filtres de la liste (familles définies côté serveur, routes/notifications.ts). « all » : aucun filtre.
export type NotificationFilter = 'all' | 'social' | 'shared' | 'challenge'

export interface NotificationListParams {
  limit?: number
  filter?: NotificationFilter
  // Id de la dernière notification déjà affichée : page suivante.
  before?: number
}

export const notificationsService = {
  async list({ limit = 20, filter = 'all', before }: NotificationListParams = {}): Promise<Notification[]> {
    const params = { limit, category: filter === 'all' ? undefined : filter, before }
    const { data } = await axios.get<Notification[]>(`${API_URL}/notifications`, { params })
    return data
  },

  async unreadCount(): Promise<number> {
    const { data } = await axios.get<{ count: number }>(`${API_URL}/notifications/unread-count`)
    return data.count
  },

  async markRead(id: number): Promise<void> {
    await axios.patch(`${API_URL}/notifications/${id}/read`)
  },

  async markAllRead(): Promise<void> {
    await axios.patch(`${API_URL}/notifications/read-all`)
  },

  async remove(id: number): Promise<void> {
    await axios.delete(`${API_URL}/notifications/${id}`)
  },

  // Personnes masquées : plus aucune notification de leur part, ni ici ni sur le téléphone.
  async listMutes(): Promise<NotificationActor[]> {
    const { data } = await axios.get<NotificationActor[]>(`${API_URL}/notifications/mutes`)
    return data
  },

  async mute(username: string): Promise<void> {
    await axios.put(`${API_URL}/notifications/mutes/${encodeURIComponent(username)}`)
  },

  async unmute(username: string): Promise<void> {
    await axios.delete(`${API_URL}/notifications/mutes/${encodeURIComponent(username)}`)
  }
}
