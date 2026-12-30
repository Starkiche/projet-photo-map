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
  // Miniatures prêtes (640 px) : url d’une photo → url de sa miniature. À lire avec adressePicThumb.
  picThumbs?: Record<string, string>
  description: string
  googleMapsLink: string
  webSiteLink?: string
  noteConsomables?: number
  noteLieu?: number
  linkedVoyagePhotos?: string[]
  visibility?: 'public' | 'private' | 'friends'
  isTopAddress?: boolean
  // Uniquement renseigné par adressesService.getById (jointure dédiée côté backend) — utilisé pour
  // savoir si l'adresse consultée appartient à l'utilisateur connecté quand elle peut venir de
  // n'importe qui (ex: fiche adresse ouverte depuis un plan de voyage).
  ownerUsername?: string
}
