import axios from 'axios'

// Albums partagés (backend/src/routes/sharedAlbums.ts) : membres, invitations, notes par auteur.
const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001/api'

export interface AlbumUser {
  username: string
  displayName?: string
  avatarUrl?: string
}

export interface AlbumMember extends AlbumUser {
  status: 'pending' | 'accepted'
}

export interface AlbumMembers {
  owner: AlbumUser | null
  // Invitations en attente : listées seulement pour le créateur.
  members: AlbumMember[]
  myStatus: 'owner' | 'pending' | 'accepted' | null
  maxMembers: number
}

export interface MemberNote {
  day: number
  text: string
  updatedAt: string
  author: AlbumUser
}

export const sharedAlbumService = {
  async members(voyageId: number): Promise<AlbumMembers> {
    const { data } = await axios.get<AlbumMembers>(`${API_URL}/voyages/${voyageId}/members`)
    return data
  },

  async invite(voyageId: number, username: string): Promise<void> {
    await axios.post(`${API_URL}/voyages/${voyageId}/members`, { username })
  },

  async respond(voyageId: number, accept: boolean): Promise<{ status: 'accepted' | 'declined'; folder: string }> {
    const { data } = await axios.post(`${API_URL}/voyages/${voyageId}/members/respond`, { accept })
    return data
  },

  // Retirer un membre (créateur) ou quitter l'album (soi-même).
  async remove(voyageId: number, username: string): Promise<void> {
    await axios.delete(`${API_URL}/voyages/${voyageId}/members/${encodeURIComponent(username)}`)
  },

  async memberNotes(voyageId: number): Promise<MemberNote[]> {
    const { data } = await axios.get<MemberNote[]>(`${API_URL}/voyages/${voyageId}/member-notes`)
    return data
  },

  async saveMemberNote(voyageId: number, day: number, text: string): Promise<void> {
    await axios.put(`${API_URL}/voyages/${voyageId}/member-notes/${day}`, { text })
  },

  async deleteMemberNote(voyageId: number, day: number, username: string): Promise<void> {
    await axios.delete(`${API_URL}/voyages/${voyageId}/member-notes/${day}/${encodeURIComponent(username)}`)
  }
}

// Message d'erreur renvoyé par le backend (axios), sinon message générique.
export const sharedAlbumErrorOf = (err: unknown, fallback = 'Une erreur est survenue'): string => {
  const data = (err as { response?: { data?: { error?: string } } })?.response?.data
  return data?.error || fallback
}
