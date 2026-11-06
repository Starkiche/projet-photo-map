// Tags de ses propres photos (backend/src/routes/photoTags.ts) : liste avec nombre de photos,
// suggestions de saisie, ajout / retrait en lot, renommage et suppression sur toute la photothèque.

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api'

export interface ITagCount {
  tag: string
  count: number
}

export interface IMyTags {
  tags: ITagCount[]
  // Nombre de ses photos sans aucun tag.
  untagged: number
}

export interface ITagSuggestions {
  // Thèmes des albums des photos (clés de PHOTOGRAPHY_INTERESTS, cf. constants/themeTags.ts).
  albumThemes: string[]
  // Pays et lieux de ces albums.
  places: string[]
  // Tags de ses autres photos de ces albums.
  albumTags: ITagCount[]
  // Ses tags les plus utilisés.
  mine: ITagCount[]
  // Tags les plus utilisés de la communauté (photos publiques).
  popular: ITagCount[]
}

export interface IBulkTagsResult {
  updated: { id: number; tags: string[] }[]
  // Photos laissées telles quelles : 10 tags atteints, vitrine sans plus aucun tag, pas à moi.
  skipped: { full: number; featured: number; notOwned: number }
}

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

export const listMyTags = () => request<IMyTags>('/photos/me/tags')

export const getTagSuggestions = (dbIds: number[]) =>
  request<ITagSuggestions>(`/photos/me/tag-suggestions?ids=${dbIds.slice(0, 300).join(',')}`)

export const bulkUpdatePhotoTags = (dbIds: number[], add: string[], remove: string[]) =>
  request<IBulkTagsResult>('/photos/me/tags/bulk', {
    method: 'POST',
    body: JSON.stringify({ photoIds: dbIds, add, remove })
  })

export const renameMyTag = (from: string, to: string) =>
  request<{ updated: number }>('/photos/me/tags/rename', { method: 'PUT', body: JSON.stringify({ from, to }) })

export const deleteMyTag = (tag: string) =>
  request<{ updated: number; skippedFeatured: number }>(`/photos/me/tags?tag=${encodeURIComponent(tag)}`, {
    method: 'DELETE'
  })
