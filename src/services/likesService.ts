import axios from 'axios'

export type LikeTargetType = 'voyage' | 'photo' | 'address' | 'list'

export interface LikeSummary {
  count: number
  liked: boolean
}

export interface LikeBatchEntry {
  target_id: number
  count: number
  liked: boolean
}

export interface Liker {
  username: string
  displayName?: string
  avatarUrl?: string
}

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001/api'

export const likesService = {
  async like(targetType: LikeTargetType, targetId: number): Promise<LikeSummary> {
    const { data } = await axios.post(`${API_URL}/likes`, { target_type: targetType, target_id: targetId })
    return data
  },

  async unlike(targetType: LikeTargetType, targetId: number): Promise<LikeSummary> {
    const { data } = await axios.delete(`${API_URL}/likes`, { params: { target_type: targetType, target_id: targetId } })
    return data
  },

  async summary(targetType: LikeTargetType, targetId: number): Promise<LikeSummary> {
    const { data } = await axios.get(`${API_URL}/likes/summary`, { params: { target_type: targetType, target_id: targetId } })
    return data
  },

  async summaryBatch(targetType: LikeTargetType, targetIds: number[]): Promise<LikeBatchEntry[]> {
    if (targetIds.length === 0) return []
    const { data } = await axios.post(`${API_URL}/likes/summary/batch`, { target_type: targetType, target_ids: targetIds })
    return data
  },

  async listLikers(targetType: LikeTargetType, targetId: number): Promise<Liker[]> {
    const { data } = await axios.get(`${API_URL}/likes/users`, { params: { target_type: targetType, target_id: targetId } })
    return data
  }
}
