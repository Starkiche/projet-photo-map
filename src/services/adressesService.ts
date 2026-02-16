import type { IAdresse } from '@/views/adressesPage/interfaces/IAdresse'

interface CreateAddressInput {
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
}

export async function loadAdresses(): Promise<IAdresse[]> {
  const res = await fetch('/adresses/dataAdresses.json')
  return res.json()
}

/**
 * Charge les photos d'une adresse en local depuis photoMap-adresses
 * @param adresseFolder - Le dossier de l'adresse (ex: 'bryans-cafe')
 * @returns Liste des noms de fichiers photos
 */
export async function loadAdressePhotos(adresseFolder: string): Promise<string[]> {
  try {
    const res = await fetch(`/adressesPhotos/${adresseFolder}/`)
    if (!res.ok) {
      console.warn(`Pas de photos trouvées pour ${adresseFolder}`)
      return []
    }
    return res.json()
  } catch (error) {
    console.error(`Erreur lors du chargement des photos de ${adresseFolder}:`, error)
    return []
  }
}

/**
 * Obtient le chemin complet d'une photo d'adresse
 * @param adresseFolder - Le dossier de l'adresse
 * @param photoName - Le nom du fichier photo
 * @returns L'URL complète de la photo
 */
export function getAdressePhotoUrl(adresseFolder: string, photoName: string): string {
  return `/adressesPhotos/${adresseFolder}/${photoName}`
}

/**
 * Génère le JSON pour ajouter une adresse via le script CLI
 * Utilisez: node scripts/addAddress.mjs '<JSON>'
 */
export function getAddressJSON(input: CreateAddressInput): string {
  return JSON.stringify(input)
}
