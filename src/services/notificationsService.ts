import axios from 'axios'

export type NotificationType =
  | 'follow'
  | 'follow_request'
  | 'like'
  | 'comment'
  | 'new_voyage'
  | 'new_address_list'
  | 'new_address'
  // Photo de l'utilisateur tirée pour le défi du jour (sans auteur d'action).
  | 'challenge_photo'
  // Albums partagés (backend/src/routes/sharedAlbums.ts).
  | 'album_invite'
  // Invitation à laquelle on a répondu (depuis la notification ou depuis l'album).
  | 'album_invite_joined'
  | 'album_invite_declined'
  | 'album_invite_accepted'
  | 'album_member_left'
  | 'album_member_removed'
  | 'shared_photos_added'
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
  // Texte figé côté serveur : titre d'un album supprimé, nombre de photos ajoutées.
  meta?: {
    title?: string
    count?: number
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
  }
  read: boolean
  createdAt: string
}

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001/api'

export const notificationsService = {
  async list(limit = 20): Promise<Notification[]> {
    const { data } = await axios.get<Notification[]>(`${API_URL}/notifications`, { params: { limit } })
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

  async removeAll(): Promise<void> {
    await axios.delete(`${API_URL}/notifications`)
  }
}
