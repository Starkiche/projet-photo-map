export interface IPhoto {
  id: number
  title: string
  thumb: string
  full: string
  type: 'image' | 'video'
  latitude: number
  longitude: number
  size: number // taille en Mo
  date: string // format ISO ou "YYYY-MM-DD"
  time?: string
  isDisplayedOnHomePage: boolean
  cameraModel: string
  largeurPX: number //en pixel
  longueurPX: number
  duration?: number // en secondes pour les vidéos
}
