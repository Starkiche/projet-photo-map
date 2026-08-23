import type { IAdresseType } from './IAdresseType'
import type { IPointsForts } from './IPointsForts'

export interface IAdresse {
  id: number
  typeOfAdress: IAdresseType[]
  title: string
  pointsForts: IPointsForts[]
  locationName: string
  country: string
  city?: string
  latitude: number
  longitude: number
  mainPicSrc: string
  additionalPicsSrc: string[]
  description: string
  googleMapsLink: string
  webSiteLink?: string
  noteConsomables?: number
  noteLieu?: number
  linkedVoyagePhotos?: string[]
  visibility?: 'public' | 'private' | 'friends'
  isTopAddress?: boolean
}
