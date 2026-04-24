import type { IPays } from '@/interfaces/IPays'

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api'

export const getAllPays = async (): Promise<IPays[]> => {
  const response = await fetch(`${API_BASE_URL}/pays`)
  return response.json()
}

export const getPays = async (nom: string): Promise<IPays | null> => {
  const response = await fetch(`${API_BASE_URL}/pays/${encodeURIComponent(nom)}`)
  if (response.status === 404) {
    return null
  }
  return response.json()
}

export const createPays = async (data: Omit<IPays, 'id'>): Promise<IPays> => {
  const token = localStorage.getItem('authToken')
  const response = await fetch(`${API_BASE_URL}/pays`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    },
    body: JSON.stringify(data)
  })
  if (!response.ok) {
    const err = await response.json()
    throw new Error(err.error || 'Erreur lors de la création du pays')
  }
  return response.json()
}

export const modifyPays = async (id: number, data: Omit<IPays, 'id'>): Promise<IPays> => {
  const token = localStorage.getItem('authToken')
  const response = await fetch(`${API_BASE_URL}/pays/${id}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    },
    body: JSON.stringify(data)
  })
  if (!response.ok) {
    const err = await response.json()
    throw new Error(err.error || 'Erreur lors de la modification du pays')
  }
  return response.json()
}
