// Reconnaissance des personnes sur ses photos (backend/src/routes/faces.ts) : données privées, visibles
// seulement par le propriétaire des photos.

// unknown : « Qui est-ce ? » · suggested : « Guillaume ? » (à confirmer) · auto : reconnu
// automatiquement · confirmed : identifié par l'utilisateur · ignored : pas un visage / à ne pas suivre.
export type FaceStatus = 'unknown' | 'suggested' | 'auto' | 'confirmed' | 'ignored'

export interface IFaceBox {
  // Proportions de l'image (0..1).
  x: number
  y: number
  w: number
  h: number
}

export interface IFace {
  id: number
  // photos.id
  photoId: number
  box: IFaceBox
  // Vignette du visage (data URL JPEG ~96 px).
  thumb: string | null
  status: FaceStatus
  personId: number | null
  personName: string | null
  similarity: number | null
}

export interface IFacePerson {
  id: number
  name: string
  photoCount: number
  // Visages qui lui ressemblent, à confirmer.
  toConfirm: number
  thumb: string | null
}

export interface IFacesStatus {
  enabled: boolean
  // Ses photos (images), et celles déjà analysées.
  total: number
  scanned: number
  faces: number
  people: number
  // Visages à identifier ou à confirmer.
  toReview: number
}

// Visage trouvé dans le navigateur (face.worker.ts), envoyé au serveur.
export interface IDetectedFace {
  box: IFaceBox
  descriptor: number[]
  score: number
  thumb: string | null
}

export type FaceAction = 'assign' | 'reject' | 'ignore' | 'clear'
