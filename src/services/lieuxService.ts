import type { ILieu } from '@/interfaces/ILieu'

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api'

export const normalizeLocationName = (name: string): string => {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

export const getAllLieux = async (): Promise<ILieu[]> => {
  const response = await fetch(`${API_BASE_URL}/lieux`)
  return response.json()
}

export const getLieuByNom = async (nom: string): Promise<ILieu> => {
  const response = await fetch(`${API_BASE_URL}/lieux/${encodeURIComponent(nom)}`)
  return response.json()
}

export const createLieu = async (data: Omit<ILieu, 'id' | 'nomNormalise'>): Promise<ILieu> => {
  const token = localStorage.getItem('authToken')
  const response = await fetch(`${API_BASE_URL}/lieux`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    },
    body: JSON.stringify(data)
  })
  if (!response.ok) {
    const err = await response.json()
    throw new Error(err.error || 'Erreur lors de la création du lieu')
  }
  return response.json()
}

export const modifyLieu = async (id: number, data: Omit<ILieu, 'id' | 'nomNormalise'>): Promise<ILieu> => {
  const token = localStorage.getItem('authToken')
  const response = await fetch(`${API_BASE_URL}/lieux/${id}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    },
    body: JSON.stringify(data)
  })
  if (!response.ok) {
    const err = await response.json()
    throw new Error(err.error || 'Erreur lors de la modification du lieu')
  }
  return response.json()
}

export const deleteLieu = async (id: number): Promise<void> => {
  const token = localStorage.getItem('authToken')
  const response = await fetch(`${API_BASE_URL}/lieux/${id}`, {
    method: 'DELETE',
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  })
  if (!response.ok) {
    const err = await response.json()
    throw new Error(err.error || 'Erreur lors de la suppression du lieu')
  }
}
