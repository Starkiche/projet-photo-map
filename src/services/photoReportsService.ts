import axios from 'axios'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001/api'

// Motifs acceptés par le backend (PHOTO_REPORT_REASONS, routes/photoReports.ts).
export type PhotoReportReason = 'inappropriate' | 'violence' | 'copyright' | 'privacy' | 'spam' | 'other'

export const PHOTO_REPORT_REASON_LABELS: Record<PhotoReportReason, string> = {
  inappropriate: 'Contenu inapproprié',
  violence: 'Violence ou contenu choquant',
  copyright: "Atteinte aux droits d'auteur",
  privacy: 'Atteinte à la vie privée',
  spam: 'Spam ou publicité',
  other: 'Autre'
}

export interface PhotoReportEntry {
  reporterUsername: string | null
  reason: PhotoReportReason
  comment: string | null
  createdAt: string
}

export interface ReportedPhoto {
  photoId: number
  title: string
  thumb: string
  folder: string
  albumTitle: string
  ownerUsername: string | null
  reports: PhotoReportEntry[]
}

export const photoReportsService = {
  async reportPhoto(photoId: number, reason: PhotoReportReason, comment?: string): Promise<void> {
    await axios.post(`${API_URL}/photos/${photoId}/report`, { reason, comment })
  },

  async adminList(): Promise<ReportedPhoto[]> {
    const { data } = await axios.get<ReportedPhoto[]>(`${API_URL}/admin/photo-reports`)
    return data
  },

  async adminDismiss(photoId: number): Promise<void> {
    await axios.delete(`${API_URL}/admin/photo-reports/${photoId}`)
  },

  async adminDeletePhoto(photoId: number): Promise<void> {
    await axios.delete(`${API_URL}/admin/photo-reports/${photoId}/photo`)
  }
}
