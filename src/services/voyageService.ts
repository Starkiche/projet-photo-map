import type { IVoyage } from '@/views/voyagesPage/interfaces/IVoyage'

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api'

export const getAllVoyagesFromDataVoyages = async (): Promise<IVoyage[]> => {
  const url = `${API_BASE_URL}/voyages`
  const response = await fetch(url)
  return response.json()
}

export const getVoyageByIdFromDataVoyages = async (id: number): Promise<IVoyage> => {
  const url = `${API_BASE_URL}/voyages/${id}`
  const response = await fetch(url)
  return response.json()
}

export const addVoyageToDataVoyages = async (data: IVoyage) => {
  const url = `${API_BASE_URL}/voyages`
  await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  })
}

export const modifyVoyageInDataVoyages = async (data: IVoyage) => {
  const url = `${API_BASE_URL}/voyages/${data.id}`
  await fetch(url, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  })
}

export const deleteVoyageFromDataVoyages = async (id: number): Promise<void> => {
  const url = `${API_BASE_URL}/voyages/${id}`
  await fetch(url, {
    method: 'DELETE'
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
