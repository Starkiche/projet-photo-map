export interface IVoyageCreateForm {
  title: string
  resume: string
  countries: string[]
  startDate: string
  endDate: string
  locations: string[]
  photos: File[]
  tags: string[]
  visibility: 'public' | 'private' | 'followers'
  // Visibilité des photos envoyées avec l'album (au plus celle de l'album).
  photosVisibility?: 'public' | 'private' | 'followers'
}
