export interface IVoyage {
  id: number
  folder: string
  title: string
  picture: string
  resume: string
  countries: string[]
  locations: string[]
  startDate: string
  endDate: string
  notes?: string[]
  dayAdresses?: Record<number, number[]>
  spineColor?: string
  spinePattern?: string
  tags: string[]
  visibility?: 'public' | 'private' | 'followers'
  ownerUsername?: string
  photoCount?: number
  createdAt?: string
  // Désactivés par le propriétaire : s'applique à l'album et à toutes ses photos.
  likesDisabled?: boolean
  commentsDisabled?: boolean
}
