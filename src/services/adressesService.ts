import type { IAdresse } from '@/views/adressesPage/interfaces/IAdresse'
import type { IAdresseOwner } from '@/views/adressesPage/interfaces/IAdresseOwner'

export interface CreateAddressInput {
  title: string
  locationName: string
  country: string
  city?: string
  latitude: number
  longitude: number
  description: string
  typeOfAdress: string[]
  pointsForts?: string[]
  noteConsomables?: number
  noteLieu?: number
  webSiteLink?: string
  googleMapsLink?: string
  mainPic?: File | null
  additionalPics?: File[]
  // « Ajouter à mes adresses » depuis l'adresse de quelqu'un d'autre : ses photos gardées dans le
  // formulaire, copiées par le serveur dans la nouvelle adresse.
  copyFrom?: { addressId: number; mainPicSrc: string; additionalPicsSrc: string[] }
}

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api'

export interface LoadAddressesFilters {
  // Seulement ces adresses (parmi celles que le visiteur peut voir).
  ids?: number[]
  // Seulement les top adresses.
  top?: boolean
}

export const loadAddresses = async (username?: string, filters: LoadAddressesFilters = {}): Promise<IAdresse[]> => {
  const params = new URLSearchParams()
  if (username) params.set('username', username)
  if (filters.ids) params.set('ids', filters.ids.join(','))
  if (filters.top) params.set('top', '1')
  const query = params.toString()
  const url = `${API_BASE_URL}/addresses${query ? `?${query}` : ''}`
  const token = localStorage.getItem('authToken')
  const res = await fetch(url, { headers: token ? { Authorization: `Bearer ${token}` } : {} })
  // Erreur (ex. 401) : liste vide plutôt que l'objet `{ error }`, que les appelants prendraient
  // pour une liste.
  if (!res.ok) return []
  return res.json()
}

// Membres ayant des adresses visibles (panneau « Adresses de la communauté ») : comptes suivis
// d'abord. Liste vide en cas d'erreur, comme loadAddresses().
export const loadAddressOwners = async (): Promise<IAdresseOwner[]> => {
  const token = localStorage.getItem('authToken')
  const res = await fetch(`${API_BASE_URL}/addresses/owners`, { headers: token ? { Authorization: `Bearer ${token}` } : {} })
  if (!res.ok) return []
  return res.json()
}

// Utilisé pour afficher la fiche détail d'une adresse dont on n'a que l'id (ex: plan de voyage,
// où l'adresse peut appartenir à n'importe qui) — renvoie aussi `ownerUsername`, absent de
// `loadAddresses()` (getAll), pour savoir si l'adresse consultée est la sienne.
export const getAddressById = async (id: number): Promise<IAdresse> => {
  const token = localStorage.getItem('authToken')
  const res = await fetch(`${API_BASE_URL}/addresses/${id}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} })
  return res.json()
}

export const createAddressEndpoint = async (formData: FormData): Promise<Response> => {
  const token = localStorage.getItem('authToken')
  return fetch(`${API_BASE_URL}/addresses`, {
    method: 'POST',
    body: formData,
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  })
}

export const updateAddressEndpoint = async (id: number, formData: FormData): Promise<Response> => {
  const token = localStorage.getItem('authToken')
  return fetch(`${API_BASE_URL}/addresses/${id}`, {
    method: 'PUT',
    body: formData,
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  })
}

export const updateAddress = async (id: number, input: Partial<CreateAddressInput>): Promise<IAdresse> => {
  const token = localStorage.getItem('authToken')
  const res = await fetch(`${API_BASE_URL}/addresses/${id}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    },
    body: JSON.stringify(input)
  })
  return res.json()
}

export const deleteAddress = async (id: number): Promise<void> => {
  const token = localStorage.getItem('authToken')
  await fetch(`${API_BASE_URL}/addresses/${id}`, {
    method: 'DELETE',
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  })
}

export const setTopAddress = async (id: number, isTopAddress: boolean): Promise<void> => {
  const token = localStorage.getItem('authToken')
  const res = await fetch(`${API_BASE_URL}/addresses/${id}/top`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    },
    body: JSON.stringify({ isTopAddress })
  })
  if (!res.ok) {
    const body = await res.json().catch(() => null)
    // `reason` : 'top_addresses_full' quand la vitrine est pleine (invitation à passer Premium).
    throw Object.assign(new Error(body?.error || 'Impossible de mettre à jour cette adresse'), { reason: body?.reason as string | undefined })
  }
}

export const getAdressePhotoUrl = (adresseFolder: string, photoName: string): string => {
  return `/adressesPhotos/${adresseFolder}/${photoName}`
}
