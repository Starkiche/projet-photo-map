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
  const token = localStorage.getItem('authToken')
  const response = await fetch(`${API_BASE_URL}/photos/popular-tags`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  })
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
import type { IPhotoPoint } from '@/interfaces/IPhotoPoint'
import { usePlanStore } from '@/stores/planStore'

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

async function fetchProfilePhotos(params: URLSearchParams, username?: string): Promise<IPhoto[]> {
  if (username) params.set('username', username)
  const token = localStorage.getItem('authToken')
  const response = await fetch(`${API_BASE_URL}/photos/all?${params}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  })
  if (!response.ok) throw new Error(`Failed to load photos: ${response.status}`)
  return response.json()
}

// Globe d'un profil : position et miniature de ses photos géolocalisées (sans les vidéos). Un serveur
// pas encore à jour ignore `points` et renvoie le détail de toutes les photos : converti ici.
export async function loadPhotoPoints(username?: string): Promise<IPhotoPoint[]> {
  const photos: (Partial<IPhoto> & { imageUrl?: string })[] = await fetchProfilePhotos(new URLSearchParams({ points: '1' }), username)
  return photos
    .filter((p) => p.dbId && p.type !== 'video' && p.latitude && p.longitude)
    .map((p) => ({
      dbId: p.dbId!,
      latitude: p.latitude!,
      longitude: p.longitude!,
      imageUrl: p.imageUrl || p.gridThumb || p.thumb || p.url || ''
    }))
}

// Au-delà, l'adresse de la requête serait trop longue (pile de tout un pays) : toutes les photos du
// profil sont demandées, l'appelant y prend celles qu'il cherche.
const PHOTO_DETAILS_MAX_IDS = 300

// Détail de photos du globe, à leur ouverture.
export const loadPhotoDetails = (dbIds: number[], username?: string): Promise<IPhoto[]> =>
  fetchProfilePhotos(new URLSearchParams(dbIds.length <= PHOTO_DETAILS_MAX_IDS ? { ids: dbIds.join(',') } : {}), username)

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
  if (response.ok) usePlanStore().markStorageChanged()
  return response.json()
}

// Récupère une photo en JPEG via le backend (GET /api/photos/:id/download) : les images R2 n'ont
// pas d'en-têtes CORS, le navigateur ne peut donc pas les récupérer directement pour en faire un
// fichier. Requête authentifiée (photos "abonnés" / privées). Sert au téléchargement et à l'envoi
// de la photo par le partage natif du téléphone (ModalSharePhoto.vue).
// `source` : l'original (ou sa version retouchée) quand il existe, au lieu de la version d'affichage
// — pour une image à recadrer (couverture, photo de profil), qui doit rester nette en grand.
export async function fetchPhotoFile(dbId: number, title?: string, options?: { source?: boolean }): Promise<File> {
  const token = localStorage.getItem('authToken')
  const response = await fetch(`${API_BASE_URL}/photos/${dbId}/download${options?.source ? '?quality=source' : ''}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  })
  if (!response.ok) {
    const body = await response.json().catch(() => null)
    throw new Error(body?.error || `Erreur ${response.status}`)
  }
  const blob = await response.blob()
  // Nom proposé par le serveur (Content-Disposition), sinon dérivé du titre.
  const disposition = response.headers.get('content-disposition') ?? ''
  const encodedName = disposition.match(/filename\*=UTF-8''([^;]+)/)?.[1]
  const fileName = encodedName ? decodeURIComponent(encodedName) : `${(title || `photo-${dbId}`).replace(/\.[^.]+$/, '')}.jpg`
  return new File([blob], fileName, { type: blob.type || 'image/jpeg' })
}

export function saveFile(file: File): void {
  const objectUrl = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = objectUrl
  link.download = file.name
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(objectUrl), 10000)
}

// Vues et téléchargements d'une photo. Ouvrir la photo enregistre une vue (une par personne et par
// jour, jamais celles du propriétaire) et renvoie les deux compteurs.
export interface IPhotoStats {
  views: number
  downloads: number
}
export async function recordPhotoView(dbId: number): Promise<IPhotoStats | null> {
  const token = localStorage.getItem('authToken')
  if (!token) return null
  try {
    const response = await fetch(`${API_BASE_URL}/photos/${dbId}/views`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` }
    })
    return response.ok ? ((await response.json()) as IPhotoStats) : null
  } catch {
    return null
  }
}

// Lien de téléchargement direct (R2, quelques minutes) du fichier d'origine d'une photo, ou de sa
// version retouchée pleine résolution ; `url: null` pour une photo sans original (envoyée avant
// leur conservation, ou vidéo).
async function getPhotoDownloadLink(dbId: number): Promise<{ url: string | null; fileName?: string }> {
  const token = localStorage.getItem('authToken')
  const response = await fetch(`${API_BASE_URL}/photos/${dbId}/download-link`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  })
  if (!response.ok) {
    const body = await response.json().catch(() => null)
    throw new Error(body?.error || `Erreur ${response.status}`)
  }
  return response.json()
}

// Bouton « Télécharger » : l'original tel qu'envoyé, récupéré par le navigateur directement depuis
// le stockage (pièce jointe, rien ne passe par le serveur ni en mémoire) ; à défaut, la version
// affichée convertie en JPEG par le serveur.
export async function downloadPhotoFile(dbId: number, title?: string): Promise<void> {
  const { url } = await getPhotoDownloadLink(dbId)
  if (url) {
    const link = document.createElement('a')
    link.href = url
    document.body.appendChild(link)
    link.click()
    link.remove()
    return
  }
  saveFile(await fetchPhotoFile(dbId, title))
}

// Page « Toutes mes photos » (MyPhotosPage.vue), 1er temps : id + date de toutes les photos que
// le compte connecté a ajoutées, plus récentes d'abord ('' = sans date, à la fin).
export interface IMyPhotosIndex {
  ids: number[]
  dates: string[]
}

// Filtre par tag (`tag`), ou seulement les photos sans aucun tag (`untagged`).
export interface IMyPhotosFilter {
  tag?: string
  untagged?: boolean
  // Personne reconnue sur la photo (face_people.id, routes/faces.ts), combinable avec un tag.
  person?: number
}

export async function loadMyPhotosIndex(filter: IMyPhotosFilter = {}): Promise<IMyPhotosIndex> {
  const token = localStorage.getItem('authToken')
  const params = new URLSearchParams()
  if (filter.tag) params.set('tag', filter.tag)
  else if (filter.untagged) params.set('untagged', '1')
  if (filter.person) params.set('person', String(filter.person))
  const query = params.toString()
  const response = await fetch(`${API_BASE_URL}/photos/me/index${query ? `?${query}` : ''}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  })
  if (!response.ok) throw new Error(`Erreur ${response.status}`)
  return response.json()
}

// 2e temps : le détail des photos affichées (300 max par appel), avec leur miniature de grille.
export async function loadMyPhotosByIds(ids: number[]): Promise<IPhoto[]> {
  const token = localStorage.getItem('authToken')
  const response = await fetch(`${API_BASE_URL}/photos/me?ids=${ids.join(',')}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  })
  if (!response.ok) throw new Error(`Erreur ${response.status}`)
  return response.json()
}
