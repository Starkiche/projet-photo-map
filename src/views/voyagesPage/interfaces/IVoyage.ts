export interface IVoyage {
  id: number
  type: 'voyage' | 'evenement'
  folder: string
  title: string
  picture: string
  resume: string
  country: string
  locations: string[]
  startDate: string
  endDate: string
  participants: string[]
  biomes?: string[]
}
