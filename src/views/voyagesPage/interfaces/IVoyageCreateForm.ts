export interface IVoyageCreateForm {
  type: 'voyage' | 'evenement'
  title: string
  folder: string
  resume: string
  country: string
  startDate: string
  endDate: string
  locations: string[]
  participants: string[]
  photos: File[]
}
