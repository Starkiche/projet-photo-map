import type { IPhotoEditSettings } from '@/views/mainPicturesPage/components/photoEditor/photoEditTypes'

// Retouche d'une photo (éditeur du site), cf. backend routes/photoEdit.ts. Adressée par photos.id
// (`dbId` côté frontend).
const API_BASE_URL = import.meta.env.VITE_API_URL || '/api'

const authHeaders = (): Record<string, string> => {
  const token = localStorage.getItem('authToken')
  return token ? { Authorization: `Bearer ${token}` } : {}
}

const errorFrom = async (response: Response, fallback: string): Promise<Error> => {
  const body = await response.json().catch(() => null)
  return new Error(body?.error || fallback)
}

export interface IPhotoEditInfo {
  isEdited: boolean
  settings: IPhotoEditSettings | null
  source: { width: number; height: number }
}

export interface IPhotoEditResult {
  url: string
  publicId: string
  largeurPX: number
  longueurPX: number
  isEdited: boolean
  // Vidéo retouchée : nouveau fichier et durée.
  videoUrl?: string
  duration?: number | null
}

export const getPhotoEdit = async (dbId: number): Promise<IPhotoEditInfo> => {
  const response = await fetch(`${API_BASE_URL}/photos/${dbId}/edit`, { headers: authHeaders() })
  if (!response.ok) throw await errorFrom(response, 'Impossible de charger la photo')
  return response.json()
}

// Image de départ (l'original si la photo a déjà été retouchée), relayée par le serveur pour que le
// navigateur puisse en lire les pixels.
export const getPhotoEditSource = async (dbId: number): Promise<Blob> => {
  const response = await fetch(`${API_BASE_URL}/photos/${dbId}/edit/source`, { headers: authHeaders() })
  if (!response.ok) throw await errorFrom(response, 'Impossible de charger la photo')
  return response.blob()
}

export const savePhotoEdit = async (dbId: number, image: Blob, settings: IPhotoEditSettings): Promise<IPhotoEditResult> => {
  const formData = new FormData()
  formData.append('image', image, 'edit.jpg')
  formData.append('settings', JSON.stringify(settings))
  const response = await fetch(`${API_BASE_URL}/photos/${dbId}/edit`, { method: 'PUT', headers: authHeaders(), body: formData })
  if (!response.ok) throw await errorFrom(response, "Impossible d'enregistrer la retouche")
  return response.json()
}

// --- Vidéo (routes/videoEdit.ts) : même principe ---

export interface IVideoEditInfo {
  isEdited: boolean
  settings: IPhotoEditSettings | null
  source: { width: number; height: number; duration: number | null }
}

export const getVideoEdit = async (dbId: number): Promise<IVideoEditInfo> => {
  const response = await fetch(`${API_BASE_URL}/photos/${dbId}/video-edit`, { headers: authHeaders() })
  if (!response.ok) throw await errorFrom(response, 'Impossible de charger la vidéo')
  return response.json()
}

// Vidéo de départ (l'original si elle a déjà été retouchée).
export const getVideoEditSource = async (dbId: number): Promise<Blob> => {
  const response = await fetch(`${API_BASE_URL}/photos/${dbId}/video-edit/source`, { headers: authHeaders() })
  if (!response.ok) throw await errorFrom(response, 'Impossible de charger la vidéo')
  return response.blob()
}

export const saveVideoEdit = async (
  dbId: number,
  edited: { video: Blob; poster: Blob; width: number; height: number; duration: number },
  settings: IPhotoEditSettings
): Promise<IPhotoEditResult> => {
  const formData = new FormData()
  formData.append('video', edited.video, 'video.mp4')
  formData.append('poster', edited.poster, 'apercu.jpg')
  formData.append('width', String(edited.width))
  formData.append('height', String(edited.height))
  formData.append('duration', String(edited.duration))
  formData.append('settings', JSON.stringify(settings))
  const response = await fetch(`${API_BASE_URL}/photos/${dbId}/video-edit`, { method: 'PUT', headers: authHeaders(), body: formData })
  if (!response.ok) throw await errorFrom(response, "Impossible d'enregistrer la vidéo")
  return response.json()
}

// Rétablit la vidéo d'origine, avec son image d'aperçu (calculée par le navigateur).
export const revertVideoEdit = async (dbId: number, poster: Blob): Promise<IPhotoEditResult> => {
  const formData = new FormData()
  formData.append('poster', poster, 'apercu.jpg')
  const response = await fetch(`${API_BASE_URL}/photos/${dbId}/video-edit/revert`, { method: 'POST', headers: authHeaders(), body: formData })
  if (!response.ok) throw await errorFrom(response, "Impossible de rétablir l'original")
  return response.json()
}

export const revertPhotoEdit = async (dbId: number): Promise<IPhotoEditResult> => {
  const response = await fetch(`${API_BASE_URL}/photos/${dbId}/edit`, { method: 'DELETE', headers: authHeaders() })
  if (!response.ok) throw await errorFrom(response, "Impossible de rétablir l'original")
  return response.json()
}
