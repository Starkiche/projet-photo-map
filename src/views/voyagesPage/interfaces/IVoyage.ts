export interface IVoyage {
  id: number
  folder: string
  title: string
  picture: string
  // Miniature de la couverture (720 px) pour les cartes ; absente tant qu'elle n'est pas générée.
  coverThumb?: string
  resume: string
  countries: string[]
  locations: string[]
  startDate: string
  endDate: string
  notes?: string[]
  dayAdresses?: Record<number, number[]>
  spineColor?: string
  spinePattern?: string
  // Design de la carte (cf. constants/albumCardStyles.ts), absent = livre classique.
  cardStyle?: string
  // Détail d'un album : nombre max de photos et vidéos (offre de son créateur, 300 / 600).
  photoLimit?: number
  // Tri des photos choisi par le créateur, le même pour tous les visiteurs.
  photoSort?: 'date-desc' | 'date-asc' | 'custom'
  tags: string[]
  visibility?: 'public' | 'private' | 'followers'
  ownerUsername?: string
  photoCount?: number
  createdAt?: string
  // Désactivés par le propriétaire : s'applique à l'album et à toutes ses photos.
  likesDisabled?: boolean
  commentsDisabled?: boolean
  // Album partagé (membres invités, cf. sharedAlbumService.ts).
  isShared?: boolean
  // Statut du visiteur sur cet album (invité en attente / membre), renvoyé avec l'album.
  myMembership?: 'pending' | 'accepted'
  // Album préféré épinglé sur le profil de son créateur : rang (0, 1, 2), absent sinon.
  favoriteOrder?: number
}
