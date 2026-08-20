export interface IPhoto {
  id: number
  dbId?: number // clé technique (photos.id) — utilisée pour adresser likes/commentaires
  title: string
  thumb: string
  full: string
  url: string
  type: 'image' | 'video'
  latitude: number
  longitude: number
  size: number // taille en Mo
  date: string // format ISO ou "YYYY-MM-DD"
  time?: string
  publicId?: string
  isDisplayedOnHomePage: boolean
  isMain: boolean // true si c'est la photo principale du voyage
  cameraModel: string
  largeurPX: number //en pixel
  longueurPX: number
  duration?: number // en secondes pour les vidéos
  sizeLevel?: number // 1 à 5 — détermine la largeur d'affichage (400 à 600px)
  linked_address_id?: number
  linked_lieu_id?: number
}
