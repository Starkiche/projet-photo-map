import axios from 'axios'

// Centre d'aide (backend/src/routes/help.ts).
const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001/api'

export interface HelpTopicSummary {
  id: number
  categoryId: number
  slug: string
  title: string
  summary: string
  icon: string
  position: number
  // Brouillon : visible des admins seulement.
  published: boolean
  updatedAt: string
}

export interface HelpCategory {
  id: number
  title: string
  icon: string
  position: number
  topics: HelpTopicSummary[]
}

export interface HelpTopic extends HelpTopicSummary {
  content: string
  category: { id: number; title: string; icon: string }
  siblings: HelpTopicSummary[]
}

export interface HelpTopicInput {
  categoryId: number
  title: string
  summary: string
  icon: string
  content: string
  published: boolean
}

export const helpService = {
  async list(): Promise<HelpCategory[]> {
    const { data } = await axios.get<HelpCategory[]>(`${API_URL}/help`)
    return data
  },

  async search(q: string): Promise<HelpTopicSummary[]> {
    const { data } = await axios.get<HelpTopicSummary[]>(`${API_URL}/help/search`, { params: { q } })
    return data
  },

  async topic(slug: string): Promise<HelpTopic> {
    const { data } = await axios.get<HelpTopic>(`${API_URL}/help/topics/${encodeURIComponent(slug)}`)
    return data
  },

  // ─── Admin ───
  async createCategory(title: string, icon: string): Promise<HelpCategory> {
    const { data } = await axios.post<HelpCategory>(`${API_URL}/admin/help/categories`, { title, icon })
    return data
  },

  async updateCategory(id: number, title: string, icon: string): Promise<void> {
    await axios.put(`${API_URL}/admin/help/categories/${id}`, { title, icon })
  },

  async deleteCategory(id: number): Promise<void> {
    await axios.delete(`${API_URL}/admin/help/categories/${id}`)
  },

  async reorderCategories(ids: number[]): Promise<void> {
    await axios.put(`${API_URL}/admin/help/categories-order`, { ids })
  },

  async createTopic(input: HelpTopicInput): Promise<HelpTopicSummary> {
    const { data } = await axios.post<HelpTopicSummary>(`${API_URL}/admin/help/topics`, input)
    return data
  },

  async updateTopic(id: number, input: HelpTopicInput): Promise<HelpTopicSummary> {
    const { data } = await axios.put<HelpTopicSummary>(`${API_URL}/admin/help/topics/${id}`, input)
    return data
  },

  async deleteTopic(id: number): Promise<void> {
    await axios.delete(`${API_URL}/admin/help/topics/${id}`)
  },

  async reorderTopics(ids: number[]): Promise<void> {
    await axios.put(`${API_URL}/admin/help/topics-order`, { ids })
  },

  async uploadImage(file: File): Promise<string> {
    const formData = new FormData()
    formData.append('image', file)
    const { data } = await axios.post<{ url: string }>(`${API_URL}/admin/help/image`, formData)
    return data.url
  }
}

export const helpErrorOf = (err: unknown, fallback = 'Une erreur est survenue'): string =>
  (err as { response?: { data?: { error?: string } } })?.response?.data?.error || fallback
