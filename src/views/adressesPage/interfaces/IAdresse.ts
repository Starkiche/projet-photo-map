export interface IAdresse {
  id: number
  typeOfAdress: string
  title: string
  locationName: string
  latitude: number
  longitude: number
  mainPicSrc: string
  additionalPicsSrc: string[]
  description: string
  googleMapsLink: string
  webSiteLink?: string
}
