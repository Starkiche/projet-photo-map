// Envoi de photos et vidéos depuis un téléphone via QR code (cf. backend routes/uploadLinks.ts).
import { buildVideoFormData, type IVideoUploadData, type SkippedUpload } from './voyageService'

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api'

export interface UploadLinkInfo {
  title: string
  photoCount: number
  maxPhotos: number
  // Durée maximale des vidéos (s), selon l'offre.
  videoMaxSeconds?: number
  expiresAt: string | null
}

export type UploadLinkError = Error & { reason?: string; status?: number }

const errorOf = async (response: Response, fallback: string) => {
  const body = await response.json().catch(() => null)
  const error = new Error(body?.error || fallback) as UploadLinkError
  error.reason = body?.reason
  error.status = response.status
  return error
}

// Lien vraiment expiré (et non une erreur passagère : réseau, serveur occupé ou qui redémarre).
export const isExpiredLinkError = (err: unknown) => (err as UploadLinkError | undefined)?.reason === 'expired_link' || (err as UploadLinkError | undefined)?.status === 410

export const uploadLinkService = {
  // Propriétaire connecté (PC) : nouveau lien d'envoi pour son album.
  async create(voyageId: number): Promise<{ token: string; expiresAt: string | null }> {
    const token = localStorage.getItem('authToken')
    const response = await fetch(`${API_BASE_URL}/voyages/${voyageId}/upload-link`, {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : {}
    })
    if (!response.ok) throw await errorOf(response, "Impossible de créer le lien d'envoi")
    return response.json()
  },

  // Téléphone (sans session) : album visé par le lien.
  async info(linkToken: string): Promise<UploadLinkInfo> {
    const response = await fetch(`${API_BASE_URL}/upload-links/${encodeURIComponent(linkToken)}`)
    if (!response.ok) throw await errorOf(response, "Ce lien d'envoi n'est plus valable")
    return response.json()
  },

  // Téléphone : un lot de photos (multipart, champ "photos").
  // Renvoie les photos refusées une à une par le serveur (format non pris en charge…).
  async upload(linkToken: string, formData: FormData): Promise<SkippedUpload[]> {
    const response = await fetch(`${API_BASE_URL}/upload-links/${encodeURIComponent(linkToken)}/photos`, {
      method: 'PUT',
      body: formData
    })
    if (!response.ok) throw await errorOf(response, "Erreur lors de l'envoi des photos")
    return ((await response.json().catch(() => null)) as { skipped?: SkippedUpload[] } | null)?.skipped ?? []
  },

  // Téléphone : une vidéo préparée (720p) avec son aperçu.
  async uploadVideo(linkToken: string, data: IVideoUploadData): Promise<void> {
    const response = await fetch(`${API_BASE_URL}/upload-links/${encodeURIComponent(linkToken)}/videos`, {
      method: 'PUT',
      body: buildVideoFormData(data)
    })
    if (!response.ok) throw await errorOf(response, "Erreur lors de l'envoi de la vidéo")
  },

  // Adresse de la page d'envoi, encodée dans le QR code.
  pageUrl(linkToken: string): string {
    return `${window.location.origin}/envoi/${encodeURIComponent(linkToken)}`
  }
}
