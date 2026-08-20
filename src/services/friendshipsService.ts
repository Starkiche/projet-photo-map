import axios from 'axios'
import type { FriendshipStatus } from './usersService'

export interface FriendshipSummary {
  id: number
  status: 'pending' | 'accepted' | 'declined'
  direction: 'sent' | 'received'
  username: string
  displayName?: string
}

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001/api'

export const friendshipsService = {
  async sendRequest(username: string): Promise<{ status: FriendshipStatus }> {
    const { data } = await axios.post(`${API_URL}/friendships`, { username })
    return data
  },

  async respond(friendshipId: number, status: 'accepted' | 'declined'): Promise<{ status: string }> {
    const { data } = await axios.patch(`${API_URL}/friendships/${friendshipId}`, { status })
    return data
  },

  async remove(friendshipId: number): Promise<void> {
    await axios.delete(`${API_URL}/friendships/${friendshipId}`)
  },

  async list(params?: { status?: string; direction?: 'sent' | 'received' }): Promise<FriendshipSummary[]> {
    const { data } = await axios.get<FriendshipSummary[]>(`${API_URL}/friendships`, { params })
    return data
  }
}
