import type { IAdresse } from '@/views/adressesPage/interfaces/IAdresse'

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
}

export interface PaginatedAddressesResponse {
  data: IAdresse[]
  pagination: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api'

export const loadAddresses = async (): Promise<IAdresse[]> => {
  const res = await fetch(`${API_BASE_URL}/addresses?limit=1000`)
  const data = await res.json()
  return data.data || []
}

export const loadAddressesPaginated = async (
  page: number = 1,
  limit: number = 20
): Promise<PaginatedAddressesResponse> => {
  const res = await fetch(`${API_BASE_URL}/addresses?page=${page}&limit=${limit}`)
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

export const getAdressePhotoUrl = (adresseFolder: string, photoName: string): string => {
  return `/adressesPhotos/${adresseFolder}/${photoName}`
}
