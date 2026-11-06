// Reconnaissance des personnes sur ses photos (backend/src/routes/faces.ts). Tout est limité au compte
// connecté et à ses propres photos.
import type { FaceAction, IDetectedFace, IFace, IFacePerson, IFacesStatus } from '@/interfaces/IFace'

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api'

const authHeaders = (json = false): Record<string, string> => {
  const token = localStorage.getItem('authToken')
  return { ...(json && { 'Content-Type': 'application/json' }), ...(token ? { Authorization: `Bearer ${token}` } : {}) }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, { ...init, headers: authHeaders(!!init.body) })
  const body = await response.json().catch(() => null)
  if (!response.ok) throw new Error(body?.error || `Erreur ${response.status}`)
  return body as T
}

export const getFacesStatus = () => request<IFacesStatus>('/faces/status')

// Désactiver efface tous les visages et toutes les personnes.
export const setFacesEnabled = (enabled: boolean) =>
  request<{ enabled: boolean }>('/faces/settings', { method: 'PUT', body: JSON.stringify({ enabled }) })

// Photos à analyser (`ids` : seulement parmi celles-ci).
export const getPhotosToScan = (limit = 20, ids?: number[]) =>
  request<{ id: number; url: string }[]>(`/faces/pending?limit=${limit}${ids?.length ? `&ids=${ids.join(',')}` : ''}`)

export interface IScanResult {
  photoId: number
  // Image analysée (photos.url) : ignorée par le serveur si la photo a changé entre-temps.
  src: string
  faces: IDetectedFace[]
}

export const saveScanResults = (results: IScanResult[]) =>
  request<{ scanned: number[]; skipped: number; faces: IFace[] }>('/faces/scan', {
    method: 'POST',
    body: JSON.stringify({ results })
  })

export const getPhotoFaces = (photoId: number) =>
  request<{ enabled: boolean; scanned: boolean; faces: IFace[] }>(`/faces/photos/${photoId}`)

export interface IFaceUpdate {
  action: FaceAction
  personId?: number
  name?: string
}

// `recognized` : ses autres visages reconnus ou proposés grâce à cette identification.
export const updateFaces = (faceIds: number[], update: IFaceUpdate) =>
  request<{ personId: number | null; recognized: number; faces: IFace[] }>('/faces/update', {
    method: 'POST',
    body: JSON.stringify({ faceIds, ...update })
  })

export const listPeople = () => request<IFacePerson[]>('/faces/people')

export const renamePerson = (id: number, name: string) =>
  request<{ id: number; name: string; merged: boolean }>(`/faces/people/${id}`, {
    method: 'PUT',
    body: JSON.stringify({ name })
  })

export const deletePerson = (id: number) => request<{ deleted: number }>(`/faces/people/${id}`, { method: 'DELETE' })

// `todo` : inconnus et propositions ensemble (page Personnes, liste « À identifier »).
export type FaceReviewQuery = { status: 'todo' | 'unknown' | 'suggested' } | { personId: number }

export const reviewFaces = (query: FaceReviewQuery, limit = 60, offset = 0) => {
  const params = new URLSearchParams({ limit: String(limit), offset: String(offset) })
  if ('personId' in query) params.set('personId', String(query.personId))
  else params.set('status', query.status)
  return request<{ total: number; faces: IFace[] }>(`/faces/review?${params}`)
}
