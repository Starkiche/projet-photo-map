import axios from 'axios'
import type { LikeTargetType } from './likesService'

export interface Comment {
  id: number
  userId: number
  username: string
  displayName?: string
  avatarUrl?: string
  body: string
  createdAt: string
  editedAt?: string
}

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001/api'

export const commentsService = {
  async list(targetType: LikeTargetType, targetId: number): Promise<Comment[]> {
    const { data } = await axios.get(`${API_URL}/comments`, { params: { target_type: targetType, target_id: targetId } })
    return data
  },

  async create(targetType: LikeTargetType, targetId: number, body: string): Promise<Comment> {
    const { data } = await axios.post(`${API_URL}/comments`, { target_type: targetType, target_id: targetId, body })
    return data
  },

  async update(commentId: number, body: string): Promise<void> {
    await axios.patch(`${API_URL}/comments/${commentId}`, { body })
  },

  async remove(commentId: number): Promise<void> {
    await axios.delete(`${API_URL}/comments/${commentId}`)
  }
}
