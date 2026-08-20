export interface IVoyageCreateForm {
  title: string
  resume: string
  country: string
  startDate: string
  endDate: string
  locations: string[]
  photos: File[]
  tags: string[]
  visibility: 'public' | 'private' | 'friends'
}
