export interface IPhoto {
  id: number
  // Album partagé : auteur de la photo (avatar dans la grille, « Ajoutée par » dans la visionneuse).
  addedBy?: { username: string; displayName?: string; avatarUrl?: string }
  dbId?: number // clé technique (photos.id) — utilisée pour adresser likes/commentaires
  title: string
  thumb: string
  // Miniature carrée 400 px pour les petites cases de grille (absente tant qu'elle n'est pas générée).
  gridThumb?: string
  // Miniature 640 px de haut, proportions gardées, pour la grille d'un album sur PC (idem).
  rowThumb?: string
  full: string
  url: string
  type: 'image' | 'video'
  latitude: number
  longitude: number
  size: number // taille en Mo
  date: string // format YYYY-MM-DD (imposé)
  // Heure de prise de vue "HH:MM:SS" (EXIF ou nom de fichier), si connue.
  takenTime?: string
  publicId?: string
  isDisplayedOnHomePage: boolean
  isMain: boolean // true si c'est la photo principale du voyage
  cameraModel: string
  iso?: number
  aperture?: number
  shutterSpeed?: number // en secondes (0.004 = 1/250s)
  focalLength?: number // en mm, équivalent 35mm si disponible
  largeurPX: number //en pixel
  longueurPX: number
  duration?: number // en secondes pour les vidéos
  // Vidéo (type 'video') : fichier MP4 ; url / thumb restent son image d'aperçu.
  videoUrl?: string
  linked_address_id?: number
  // Toujours synchronisée avec la visibilité de l'album contenant (backend) — jamais éditée
  // indépendamment côté photo.
  visibility?: 'public' | 'followers' | 'private'
  // Visibilité de son album (renvoyée avec les photos d'un album) : contraint celle de la photo
  albumVisibility?: 'public' | 'followers' | 'private'
  // Album partagé : photos toujours publiques (visibles par tous ceux qui voient l'album), non modifiable
  albumShared?: boolean
  // Album de la photo, quand elle est servie hors de son album (globe, vitrine, « Toutes mes photos »).
  albumFolder?: string
  albumTitle?: string
  // Obligatoire (au moins 1) dès que isDisplayedOnHomePage est vrai — voir ModalPhotoTags.vue.
  tags?: string[]
  // Masque le post de cette photo dans le fil d'actualité, sans rien changer d'autre (visibilité,
  // mise à la une...) — voir ExploreFeedPhotoCard.vue.
  hiddenFromFeed?: boolean
}
