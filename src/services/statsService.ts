const API_BASE_URL = import.meta.env.VITE_API_URL || '/api'

export interface IStats {
  content: {
    voyageCount: number
    photoCount: number
    addressCount: number
    paysCount: number
    pays: string[]
  }
  r2: {
    objectCount: number | null
    payloadSizeBytes: number | null
    classARequests: number
    classBRequests: number
  } | null
  analytics: {
    totalVisits: number
    totalPageViews: number
    topPages: { path: string; views: number }[]
    period: string
  } | null
  cfConfigured: boolean
  postgres: {
    dbSizeBytes: number
  } | null
}

export const getStats = async (): Promise<IStats> => {
  const token = localStorage.getItem('authToken')
  const res = await fetch(`${API_BASE_URL}/stats`, {
    headers: { Authorization: `Bearer ${token}` }
  })
  if (!res.ok) throw new Error('Failed to fetch stats')
  return res.json()
}
