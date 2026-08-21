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
}
