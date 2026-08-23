import type { ILieu } from '@/interfaces/ILieu'

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api'

export const normalizeLocationName = (name: string): string => {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

export const getAllLieux = async (username?: string): Promise<ILieu[]> => {
  const url = `${API_BASE_URL}/lieux${username ? `?username=${encodeURIComponent(username)}` : ''}`
  const token = localStorage.getItem('authToken')
  const response = await fetch(url, { headers: token ? { Authorization: `Bearer ${token}` } : {} })
  return response.json()
}

export const getLieuByNom = async (nom: string): Promise<ILieu> => {
  const token = localStorage.getItem('authToken')
  const response = await fetch(`${API_BASE_URL}/lieux/${encodeURIComponent(nom)}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  })
  return response.json()
}

export const createLieu = async (
  data: Omit<ILieu, 'id' | 'nomNormalise'>,
  mainPic?: File | null,
  additionalPics?: File[]
): Promise<ILieu> => {
  const token = localStorage.getItem('authToken')

  const formData = new FormData()
  formData.append('nom', data.nom)
  formData.append('latitude', String(data.latitude))
  formData.append('longitude', String(data.longitude))
  formData.append('pays', data.pays ?? '')
  formData.append('titreAffiche', data.titreAffiche ?? '')
  formData.append('stats', JSON.stringify(data.stats ?? {}))
  formData.append('histoire', data.histoire ?? '')
  formData.append('culture', data.culture ?? '')
  formData.append('interetsAVisiter', data.interetsAVisiter ?? '')

  if (mainPic) formData.append('mainPic', mainPic)
  for (const file of additionalPics ?? []) formData.append('additionalPics', file)

  const response = await fetch(`${API_BASE_URL}/lieux`, {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: formData
  })
  if (!response.ok) {
    const err = await response.json()
    throw new Error(err.error || 'Erreur lors de la création du lieu')
  }
  return response.json()
}

export const modifyLieu = async (
  id: number,
  data: Omit<ILieu, 'id' | 'nomNormalise'>,
  newMainPic?: File | null,
  newAdditionalPics?: File[]
): Promise<ILieu> => {
  const token = localStorage.getItem('authToken')

  const formData = new FormData()
  formData.append('nom', data.nom)
  formData.append('latitude', String(data.latitude))
  formData.append('longitude', String(data.longitude))
  formData.append('pays', data.pays ?? '')
  formData.append('titreAffiche', data.titreAffiche ?? '')
  formData.append('stats', JSON.stringify(data.stats ?? {}))
  formData.append('histoire', data.histoire ?? '')
  formData.append('culture', data.culture ?? '')
  formData.append('interetsAVisiter', data.interetsAVisiter ?? '')
  formData.append('keepPhoto', data.photo ?? '')
  formData.append('keepAdditionalPics', JSON.stringify(data.additionalPics ?? []))

  if (newMainPic) formData.append('newMainPic', newMainPic)
  for (const file of newAdditionalPics ?? []) formData.append('newAdditionalPics', file)

  const response = await fetch(`${API_BASE_URL}/lieux/${id}`, {
    method: 'PUT',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: formData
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
