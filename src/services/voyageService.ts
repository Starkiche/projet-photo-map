import { usePlanStore } from '@/stores/planStore'
import type { IVoyage } from '@/views/voyagesPage/interfaces/IVoyage'

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api'

export const getAllVoyagesFromDataVoyages = async (username?: string): Promise<IVoyage[]> => {
  const url = `${API_BASE_URL}/voyages${username ? `?username=${encodeURIComponent(username)}` : ''}`
  const token = localStorage.getItem('authToken')
  const response = await fetch(url, { headers: token ? { Authorization: `Bearer ${token}` } : {} })
  if (!response.ok) {
    const body = await response.json().catch(() => null)
    throw new Error(body?.error || 'Failed to load voyages')
  }
  return response.json()
}

export const getVoyageByIdFromDataVoyages = async (id: number): Promise<IVoyage> => {
  const url = `${API_BASE_URL}/voyages/${id}`
  const token = localStorage.getItem('authToken')
  const response = await fetch(url, { headers: token ? { Authorization: `Bearer ${token}` } : {} })
  if (!response.ok) {
    const body = await response.json().catch(() => null)
    throw new Error(body?.error || `Failed to load voyage: ${id}`)
  }
  return response.json()
}

export const getVoyageByFolderFromDataVoyages = async (folder: string): Promise<IVoyage> => {
  const url = `${API_BASE_URL}/voyages/by-folder/${folder}`
  const token = localStorage.getItem('authToken')
  const response = await fetch(url, { headers: token ? { Authorization: `Bearer ${token}` } : {} })
  if (!response.ok) {
    // Le fetch API ne rejette jamais sur un statut 4xx/5xx (seulement sur une vraie erreur
    // réseau) : sans cette vérification explicite, un album privé/inexistant renvoyait son corps
    // d'erreur JSON (`{ error: "..." }`) traité comme un `IVoyage` valide — la page de
    // consultation l'affichait alors comme un album réel (vide, avec le titre/badge par défaut
    // de VoyageCard), au lieu de l'écran "album introuvable" prévu pour ce cas.
    const body = await response.json().catch(() => null)
    // Statut gardé : la page distingue « introuvable / pas accessible » d'une panne (AlbumNotFound.vue).
    throw new ApiError(body?.error || `Failed to load voyage for folder: ${folder}`, response.status)
  }
  return response.json()
}

export const modifyVoyageEndpoint = async (data: IVoyage): Promise<IVoyage> => {
  const url = `${API_BASE_URL}/voyages/${data.id}`
  const token = localStorage.getItem('authToken')

  const res = await fetch(url, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    },
    body: JSON.stringify(data)
  })
  return res.json()
}

// Photo refusée par le serveur dans un envoi par ailleurs réussi (cf. SkippedUpload, routes/voyages.ts).
export interface SkippedUpload {
  name: string
  reason: string
  // Envoi direct : clé du fichier refusé ; `alreadyRegistered` : la photo est en fait déjà dans l'album.
  displayKey?: string
  alreadyRegistered?: boolean
}

export const addPhotosToVoyageEndpoint = async (
  voyageId: number,
  formData: FormData
): Promise<{ skipped?: SkippedUpload[] }> => {
  const url = `${API_BASE_URL}/voyages/${voyageId}/photos/add`
  const token = localStorage.getItem('authToken')
  const response = await fetch(url, {
    method: 'PUT',
    body: formData,
    headers: token ? { Authorization: `Bearer ${token}` } : undefined
    // Pas de Content-Type ici, le navigateur le gère pour FormData
  })
  if (!response.ok) {
    // Le fetch API ne rejette jamais sur un statut 4xx/5xx : sans cette vérification explicite,
    // un rejet serveur (quota atteint, limite de photos par album...) passait inaperçu et affichait
    // quand même le toast de succès côté appelant.
    const body = await response.json().catch(() => null)
    throw new Error(body?.error || `Erreur lors de l'ajout des photos: ${response.statusText}`)
  }
  usePlanStore().markStorageChanged()
  return response.json()
}

// ─── Envoi direct navigateur → R2 (cf. composables/voyages/albumPhotoUpload.ts) ───

// Erreur d'API avec son statut HTTP : un 404 signale un serveur sans envoi direct (ancienne
// version), à distinguer d'un refus (quota, limite de photos par album…).
export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    // Photos refusées une à une, quand aucune du lot n'a été ajoutée (422).
    public skipped?: SkippedUpload[]
  ) {
    super(message)
  }
}

export interface DirectUploadSlot {
  displayKey: string
  displayUploadUrl: string
  sourceKey: string
  sourceContentType: string
  sourceUploadUrl: string
}

export interface DirectUploadPhoto {
  displayKey: string
  sourceKey: string | null
  name: string
  mime: string
  width: number
  height: number
  // Date du fichier sur l'appareil (ms) : date de repli (backend lib/photoDate.ts).
  lastModified?: number
}

const postJson = async <T>(url: string, body: unknown): Promise<T> => {
  const token = localStorage.getItem('authToken')
  const response = await fetch(url, {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }
  })
  if (!response.ok) {
    const data = await response.json().catch(() => null)
    throw new ApiError(data?.error || `Erreur lors de l'ajout des photos: ${response.statusText}`, response.status, data?.skipped)
  }
  return response.json()
}

// Liens d'envoi signés, un par photo (version d'affichage + original), 10 photos au plus par appel.
export const requestDirectUploadSlots = async (
  voyageId: number,
  files: { name: string; size: number; mime: string; displayType: string }[]
): Promise<DirectUploadSlot[]> =>
  (
    await postJson<{ uploads: DirectUploadSlot[] }>(`${API_BASE_URL}/voyages/${voyageId}/photos/direct-upload`, {
      files
    })
  ).uploads

// Enregistre les photos dont les fichiers sont arrivés sur R2.
export const registerDirectUpload = async (
  voyageId: number,
  photos: DirectUploadPhoto[],
  // Visibilité choisie avant l'envoi (sinon celle de l'album).
  visibility?: PhotoVisibility
): Promise<{ skipped?: SkippedUpload[] }> => {
  const result = await postJson<{ skipped?: SkippedUpload[] }>(
    `${API_BASE_URL}/voyages/${voyageId}/photos/direct-upload/register`,
    { photos, visibility }
  ).catch((error: unknown) => {
    // Aucune photo ajoutée : raisons photo par photo (dont « déjà enregistrée »).
    if (error instanceof ApiError && error.status === 422 && error.skipped) return { skipped: error.skipped }
    throw error
  })
  usePlanStore().markStorageChanged()
  return result
}

// Envoi d'un fichier sur R2 avec un lien signé : le Content-Type doit être celui du lien.
export const putToSignedUrl = async (url: string, body: Blob, contentType: string): Promise<void> => {
  const response = await fetch(url, { method: 'PUT', body, headers: { 'Content-Type': contentType } })
  if (!response.ok) {
    throw new ApiError(`Envoi vers le stockage refusé (${response.status})`, response.status)
  }
}

export const reorderVoyagePhotosEndpoint = async (folder: string, order: number[]): Promise<void> => {
  const url = `${API_BASE_URL}/voyages/${folder}/photos/order`
  const token = localStorage.getItem('authToken')
  const response = await fetch(url, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    },
    body: JSON.stringify({ order })
  })
  if (!response.ok) {
    const body = await response.json().catch(() => null)
    throw new Error(body?.error || "Erreur lors de l'enregistrement du nouvel ordre des photos")
  }
}

// Duplication d'un de ses albums (ModalDuplicateVoyage.vue) : renvoie le nouvel album.
export const duplicateVoyageEndpoint = async (id: number, title: string): Promise<{ voyage: IVoyage }> => {
  const url = `${API_BASE_URL}/voyages/${id}/duplicate`
  const token = localStorage.getItem('authToken')
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    },
    body: JSON.stringify({ title })
  })
  if (!response.ok) {
    const body = await response.json().catch(() => null)
    throw new Error(body?.error || "La duplication de l'album a échoué")
  }
  usePlanStore().markStorageChanged()
  return response.json()
}

export type TransferMode = 'move' | 'copy'

// Déplacer / copier des photos (ids = photo_id dans l'album `folder`) vers un autre album du
// propriétaire (ModalTransferPhotos.vue).
export const transferPhotosEndpoint = async (
  folder: string,
  payload: { mode: TransferMode; targetVoyageId: number; photoIds: number[] }
): Promise<{ count: number; target: { id: number; folder: string; title: string } }> => {
  const url = `${API_BASE_URL}/voyages/${folder}/photos/transfer`
  const token = localStorage.getItem('authToken')
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    },
    body: JSON.stringify(payload)
  })
  if (!response.ok) {
    const body = await response.json().catch(() => null)
    throw new Error(body?.error || 'Le transfert des photos a échoué')
  }
  usePlanStore().markStorageChanged()
  return response.json()
}

export type PhotoVisibility = 'public' | 'followers' | 'private'

// Visibilité d'une ou plusieurs photos d'un album (photo_id dans l'album).
export const setPhotosVisibilityEndpoint = async (
  folder: string,
  photoIds: number[],
  visibility: PhotoVisibility
): Promise<{ updated: number; visibility: PhotoVisibility }> => {
  const token = localStorage.getItem('authToken')
  const response = await fetch(`${API_BASE_URL}/voyages/${folder}/photos/visibility`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    },
    body: JSON.stringify({ photoIds, visibility })
  })
  if (!response.ok) {
    const body = await response.json().catch(() => null)
    throw new Error(body?.error || 'La visibilité des photos n’a pas pu être modifiée')
  }
  return response.json()
}

// « Changer la date » d'une ou plusieurs photos d'un même album (YYYY-MM-DD).
export const setPhotosDateEndpoint = async (
  folder: string,
  photoIds: number[],
  date: string
): Promise<{ updated: number; date: string }> => {
  const token = localStorage.getItem('authToken')
  const response = await fetch(`${API_BASE_URL}/voyages/${folder}/photos/date`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    },
    body: JSON.stringify({ photoIds, date })
  })
  if (!response.ok) {
    const body = await response.json().catch(() => null)
    throw new Error(body?.error || 'La date des photos n’a pas pu être modifiée')
  }
  return response.json()
}

export const deleteVoyageEndpoint = async (id: number): Promise<void> => {
  const url = `${API_BASE_URL}/voyages/${id}`
  const token = localStorage.getItem('authToken')

  const response = await fetch(url, {
    method: 'DELETE',
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  })
  // Sans cette vérification, un refus ou une panne du serveur passait pour une suppression réussie
  // (ex : « Album supprimé », retour à la liste, alors que l'album existait toujours).
  if (!response.ok) {
    const body = await response.json().catch(() => null)
    throw new Error(body?.error || `Erreur ${response.status}`)
  }
  usePlanStore().markStorageChanged()
}

export const uploadPhotosAndGenerateDataPhotosJson = async (data: FormData) => {
  const url = `${API_BASE_URL}/voyages/photos`
  return await fetch(url, {
    method: 'POST',
    body: data
    // Pas de Content-Type header - le navigateur l'ajoute automatiquement avec la bonne boundary
  })
}

export const deleteVoyageNotesEndpoint = async (id: number): Promise<void> => {
  const url = `${API_BASE_URL}/voyages/${id}/notes`
  const token = localStorage.getItem('authToken')

  const response = await fetch(url, {
    method: 'DELETE',
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  })
  // Sans cette vérification, un refus ou une panne du serveur passait pour une suppression réussie
  // (ex : « Album supprimé », retour à la liste, alors que l'album existait toujours).
  if (!response.ok) {
    const body = await response.json().catch(() => null)
    throw new Error(body?.error || `Erreur ${response.status}`)
  }
}

export const updateVoyageNotesEndpoint = async (
  id: number,
  notes: string[],
  dayAdresses?: Record<number, number[]>
): Promise<void> => {
  const url = `${API_BASE_URL}/voyages/${id}/notes`
  const token = localStorage.getItem('authToken')

  await fetch(url, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    },
    body: JSON.stringify({ notes, dayAdresses })
  })
}

// Tri des photos de l'album (créateur), appliqué à tous les visiteurs.
export const setVoyagePhotoSortEndpoint = async (
  id: number,
  sort: 'date-desc' | 'date-asc' | 'custom'
): Promise<void> => {
  const token = localStorage.getItem('authToken')
  const response = await fetch(`${API_BASE_URL}/voyages/${id}/photo-sort`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify({ sort })
  })
  if (!response.ok) {
    const body = await response.json().catch(() => null)
    throw new Error(body?.error || 'Erreur lors du changement de tri')
  }
}

export const setVoyageHiddenFromFeedEndpoint = async (id: number, hidden: boolean): Promise<void> => {
  const url = `${API_BASE_URL}/voyages/${id}/hidden-from-feed`
  const token = localStorage.getItem('authToken')

  const response = await fetch(url, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    },
    body: JSON.stringify({ hidden })
  })
  if (!response.ok) {
    const body = await response.json().catch(() => null)
    throw new Error(body?.error || 'Erreur lors du masquage du post')
  }
}

export const createVoyageEndpoint = async (data: FormData) => {
  const url = `${API_BASE_URL}/voyages/create`
  const token = localStorage.getItem('authToken')

  return await fetch(url, {
    method: 'POST',
    body: data,
    headers: token ? { Authorization: `Bearer ${token}` } : {}
    // Pas de Content-Type header - le navigateur l'ajoute automatiquement avec la bonne boundary
  })
}

// Originaux d'un album (créateur et membres d'un album partagé), pour le ZIP construit par le
// navigateur (useAlbumZipDownload.ts) : nom, taille (octets ; inconnue pour une version retouchée)
// et lien de téléchargement direct de chacun ; `missing` : photos sans original (envoyées avant).
export interface AlbumOriginalFile {
  name: string
  size: number | null
  url: string
}

export interface AlbumOriginals {
  title: string
  files: AlbumOriginalFile[]
  missing: number
}

export const getAlbumOriginals = async (folder: string): Promise<AlbumOriginals> => {
  const token = localStorage.getItem('authToken')
  const response = await fetch(`${API_BASE_URL}/voyages/${encodeURIComponent(folder)}/originals`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  })
  if (!response.ok) {
    const body = await response.json().catch(() => null)
    throw new Error(body?.error || 'Téléchargement impossible')
  }
  return response.json()
}

// Vidéo d'album déjà compressée dans le navigateur (composables/photos/videoCompression.ts).
export interface IVideoUploadData {
  video: Blob
  poster: Blob
  title: string
  duration: number
  width: number
  height: number
  date?: string
  // Date du fichier d'origine sur l'appareil (ms) : repli côté serveur si la vidéo n'a pas de date.
  lastModified?: number
  latitude?: number
  longitude?: number
  cameraModel?: string
  // Visibilité choisie avant l'envoi (sinon celle de l'album).
  visibility?: PhotoVisibility
}

// Formulaire d'envoi d'une vidéo préparée (fichier, aperçu, métadonnées) : depuis l'album, ou depuis
// le téléphone par QR code (uploadLinkService.uploadVideo).
export const buildVideoFormData = (data: IVideoUploadData): FormData => {
  const formData = new FormData()
  formData.append('video', data.video, `${data.title.replace(/\.[^.]+$/, '') || 'video'}.mp4`)
  formData.append('poster', data.poster, 'apercu.jpg')
  formData.append('title', data.title)
  formData.append('duration', String(data.duration))
  formData.append('width', String(data.width))
  formData.append('height', String(data.height))
  if (data.date) formData.append('date', data.date)
  if (data.lastModified) formData.append('lastModified', String(data.lastModified))
  if (data.cameraModel) formData.append('cameraModel', data.cameraModel)
  if (data.visibility) formData.append('visibility', data.visibility)
  if (data.latitude !== undefined && data.longitude !== undefined) {
    formData.append('latitude', String(data.latitude))
    formData.append('longitude', String(data.longitude))
  }
  return formData
}

export const uploadVideoEndpoint = async (voyageId: number, data: IVideoUploadData) => {
  const formData = buildVideoFormData(data)
  const token = localStorage.getItem('authToken')
  const response = await fetch(`${API_BASE_URL}/voyages/${voyageId}/videos`, {
    method: 'PUT',
    body: formData,
    headers: token ? { Authorization: `Bearer ${token}` } : undefined
  })
  if (!response.ok) {
    const body = await response.json().catch(() => null)
    throw new Error(body?.error || `Erreur lors de l'ajout de la vidéo: ${response.statusText}`)
  }
  usePlanStore().markStorageChanged()
  return response.json()
}
