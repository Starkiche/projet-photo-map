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

export const revertPhotoEdit = async (dbId: number): Promise<IPhotoEditResult> => {
  const response = await fetch(`${API_BASE_URL}/photos/${dbId}/edit`, { method: 'DELETE', headers: authHeaders() })
  if (!response.ok) throw await errorFrom(response, "Impossible de rétablir l'original")
  return response.json()
}
