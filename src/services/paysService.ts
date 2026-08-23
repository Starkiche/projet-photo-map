import type { IPays } from '@/interfaces/IPays'

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api'

export const getAllPays = async (): Promise<IPays[]> => {
  const response = await fetch(`${API_BASE_URL}/pays`)
  return response.json()
}
