import axios from 'axios'

interface CreateAddressPayload {
  title: string
  locationName: string
  latitude: number
  longitude: number
  description: string
  typeOfAdress: string[]
  noteConsomables?: number
  noteLieu?: number
  webSiteLink?: string
  googleMapsLink?: string
  mainPhoto: File
  additionalPhotos: File[]
}

interface AddressResponse {
  id: number
  logo: string
  typeOfAdress: string[]
  title: string
  locationName: string
  latitude: number
  longitude: number
  mainPicSrc: string
  additionalPicsSrc: string[]
  description: string
  googleMapsLink: string
  webSiteLink?: string
  noteConsomables?: number
  noteLieu?: number
}

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001'

export const adressesApi = {
  async createAddress(payload: CreateAddressPayload): Promise<AddressResponse> {
    const formData = new FormData()

    // Ajouter les données texte
    formData.append('title', payload.title)
    formData.append('locationName', payload.locationName)
    formData.append('latitude', payload.latitude.toString())
    formData.append('longitude', payload.longitude.toString())
    formData.append('description', payload.description)
    formData.append('typeOfAdress', JSON.stringify(payload.typeOfAdress))
    if (payload.noteConsomables !== undefined) formData.append('noteConsomables', payload.noteConsomables.toString())
    if (payload.noteLieu !== undefined) formData.append('noteLieu', payload.noteLieu.toString())
    if (payload.webSiteLink) formData.append('webSiteLink', payload.webSiteLink)
    if (payload.googleMapsLink) formData.append('googleMapsLink', payload.googleMapsLink)

    // Ajouter les fichiers
    formData.append('mainPhoto', payload.mainPhoto)
    payload.additionalPhotos.forEach((photo, index) => {
      formData.append(`additionalPhoto_${index}`, photo)
    })

    const response = await axios.post<AddressResponse>(`${API_URL}/api/addresses`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data'
      }
    })

    return response.data
  }
}
