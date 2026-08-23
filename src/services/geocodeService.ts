const API_BASE_URL = import.meta.env.VITE_API_URL || '/api'

export interface GeocodeResult {
  title: string
  locationName: string
  city?: string
  country: string
  latitude: number
  longitude: number
  typeOfAdress: string[]
}

export const searchPlaces = async (query: string): Promise<GeocodeResult[]> => {
  const token = localStorage.getItem('authToken')
  const url = `${API_BASE_URL}/geocode/search?q=${encodeURIComponent(query)}`
  const res = await fetch(url, { headers: token ? { Authorization: `Bearer ${token}` } : {} })
  if (!res.ok) {
    const body = await res.json().catch(() => null)
    throw new Error(body?.error || 'Impossible de rechercher ce lieu')
  }
  return res.json()
}
