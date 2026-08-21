import type { IVoyage } from '@/views/voyagesPage/interfaces/IVoyage'

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api'

export const getAllVoyagesFromDataVoyages = async (username?: string): Promise<IVoyage[]> => {
  const url = `${API_BASE_URL}/voyages${username ? `?username=${encodeURIComponent(username)}` : ''}`
  const token = localStorage.getItem('authToken')
  const response = await fetch(url, { headers: token ? { Authorization: `Bearer ${token}` } : {} })
  return response.json()
}

export const getVoyageByIdFromDataVoyages = async (id: number): Promise<IVoyage> => {
  const url = `${API_BASE_URL}/voyages/${id}`
  const token = localStorage.getItem('authToken')
  const response = await fetch(url, { headers: token ? { Authorization: `Bearer ${token}` } : {} })
  return response.json()
}

export const getVoyageByFolderFromDataVoyages = async (folder: string): Promise<IVoyage> => {
  const url = `${API_BASE_URL}/voyages/by-folder/${folder}`
  const token = localStorage.getItem('authToken')
  const response = await fetch(url, { headers: token ? { Authorization: `Bearer ${token}` } : {} })
  return response.json()
}

export const modifyVoyageEndpoint = async (data: IVoyage): Promise<IVoyage> => {
  const url = `${API_BASE_URL}/voyages/${data.id}`
  const token = localStorage.getItem('authToken')

  const res = await fetch(url, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    },
    body: JSON.stringify(data)
  })
  return res.json()
}

export const addPhotosToVoyageEndpoint = async (voyageId: number, formData: FormData) => {
  const url = `${API_BASE_URL}/voyages/${voyageId}/photos/add`
  const token = localStorage.getItem('authToken')
  await fetch(url, {
    method: 'PUT',
    body: formData,
    headers: token ? { Authorization: `Bearer ${token}` } : undefined
    // Pas de Content-Type ici, le navigateur le gère pour FormData
  })
}

export const deleteVoyageEndpoint = async (id: number): Promise<void> => {
  const url = `${API_BASE_URL}/voyages/${id}`
  const token = localStorage.getItem('authToken')

  await fetch(url, {
    method: 'DELETE',
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  })
}

export const uploadPhotosAndGenerateDataPhotosJson = async (data: FormData) => {
  const url = `${API_BASE_URL}/voyages/photos`
  return await fetch(url, {
    method: 'POST',
    body: data
    // Pas de Content-Type header - le navigateur l'ajoute automatiquement avec la bonne boundary
  })
}

export const deleteVoyageNotesEndpoint = async (id: number): Promise<void> => {
  const url = `${API_BASE_URL}/voyages/${id}/notes`
  const token = localStorage.getItem('authToken')

  await fetch(url, {
    method: 'DELETE',
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  })
}

export const updateVoyageNotesEndpoint = async (
  id: number,
  notes: string[],
  dayAdresses?: Record<number, number[]>
): Promise<void> => {
  const url = `${API_BASE_URL}/voyages/${id}/notes`
  const token = localStorage.getItem('authToken')

  await fetch(url, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    },
    body: JSON.stringify({ notes, dayAdresses })
  })
}

export const createVoyageEndpoint = async (data: FormData) => {
  const url = `${API_BASE_URL}/voyages/create`
  const token = localStorage.getItem('authToken')

  return await fetch(url, {
    method: 'POST',
    body: data,
    headers: token ? { Authorization: `Bearer ${token}` } : {}
    // Pas de Content-Type header - le navigateur l'ajoute automatiquement avec la bonne boundary
  })
}
