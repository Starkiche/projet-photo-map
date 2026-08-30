/**
 * Modifie les métadonnées d'une photo dans dataPhotos.json
 * @param photoId - L'id de la photo
 * @param folder - Le dossier du voyage
 * @param updatedFields - Les champs à mettre à jour
 * @returns Résultat de la modification
 */
export const modifyPhotoEndpoint = async (
  photoId: number,
  folder: string,
  data: Partial<IPhoto>
): Promise<{ success: boolean; message: string }> => {
  const token = localStorage.getItem('authToken')
  const url = `${API_BASE_URL}/voyages/${folder}/photos/${photoId}/meta`
  const response = await fetch(url, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    },
    body: JSON.stringify(data)
  })
  const body = await response.json()
  if (!response.ok) {
    throw new Error(body?.error || 'Failed to modify photo')
  }
  return body
}

export const getPopularPhotoTags = async (): Promise<string[]> => {
  const response = await fetch(`${API_BASE_URL}/photos/popular-tags`)
  if (!response.ok) return []
  return response.json()
}
/**
 * Charge toutes les photos depuis tous les dossiers (dataPhotos.json)
 * @returns Toutes les photos
 */
export async function loadPhotosFromAllFolders(username?: string, onHomePage?: boolean): Promise<IPhoto[]> {
  const params = new URLSearchParams()
  if (username) params.set('username', username)
  if (onHomePage) params.set('onHomePage', 'true')
  const query = params.toString()
  const url = `${API_BASE_URL}/photos/all${query ? `?${query}` : ''}`
  const token = localStorage.getItem('authToken')
  const response = await fetch(url, { headers: token ? { Authorization: `Bearer ${token}` } : {} })
  return response.json()
}
import type { IPhoto } from '@/interfaces/IPhoto'

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api'

/**
 * Charge les photos d'un dossier spécifique
 * @param folder - Le dossier du voyage
 * @returns Les photos du dossier
 */
export async function loadPhotosFromFolder(folder: string): Promise<IPhoto[]> {
  const url = `${API_BASE_URL}/photos/${folder}`
  const token = localStorage.getItem('authToken')
  const response = await fetch(url, { headers: token ? { Authorization: `Bearer ${token}` } : {} })
  if (!response.ok) {
    const body = await response.json().catch(() => null)
    throw new Error(body?.error || `Failed to load photos for folder: ${folder}`)
  }
  return response.json()
}

export const updatePhotoLinks = async (
  photoId: number,
  folder: string,
  linked_address_id: number | null
): Promise<{ success: boolean }> => {
  const token = localStorage.getItem('authToken')
  const response = await fetch(`${API_BASE_URL}/voyages/${folder}/photos/${photoId}/links`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    },
    body: JSON.stringify({ linked_address_id })
  })
  return response.json()
}

export const deletePhotoEndpoint = async (
  photoId: number,
  folder: string
): Promise<{ success: boolean; message: string }> => {
  const token = localStorage.getItem('authToken')
  const url = `${API_BASE_URL}/voyages/${folder}/photos/${photoId}`
  const response = await fetch(url, {
    method: 'DELETE',
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  })
  return response.json()
}
