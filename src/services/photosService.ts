import type { IPhoto } from '@/interfaces/IPhoto'
import type { IVoyage } from '@/views/voyagesPage/interfaces/IVoyage'
import { CloudinaryService } from '@/services/cloudinaryService'

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001/api'

/**
 * Charge les photos depuis l'API backend (qui les récupère depuis Cloudinary)
 * @param folder - Le dossier du voyage
 * @returns Les photos enrichies avec les URLs Cloudinary
 */
async function loadPhotosFromAPI(folder: string): Promise<IPhoto[]> {
  const url = `${API_BASE_URL}/photos/${folder}`
  console.log(`[Photos API] Loading from ${url}`)

  const res = await fetch(url)
  if (!res.ok) {
    const errorText = await res.text()
    console.error(`[Photos API] Error: ${res.status}`, errorText)
    throw new Error(`HTTP ${res.status}: Failed to load photos for folder ${folder}`)
  }

  const data = await res.json()
  console.log(`[Photos API] Loaded ${data.length} photos from ${folder}`, { sample: data[0] })
  return data
}

/**
 * Charge les photos de Marseille
 */
export async function loadMarseillePhotos(): Promise<IPhoto[]> {
  return loadPhotosFromAPI('2025-11-marseille')
}

/**
 * Charge les photos de Turin
 */
export async function loadTurinPhotos(): Promise<IPhoto[]> {
  return loadPhotosFromAPI('2025-12-turin')
}

/**
 * Charge les photos d'un dossier spécifique
 * Récupère les données depuis Cloudinary via l'API backend
 */
export async function loadSpecificFolderPhotos(folder: string): Promise<IPhoto[]> {
  return loadPhotosFromAPI(folder)
}

/**
 * Charge les photos depuis tous les dossiers voyages
 */
export async function loadPhotosFromAllFolders(): Promise<IPhoto[]> {
  try {
    // D'abord essayer de charger via l'API
    const voyagesRes = await fetch(`${API_BASE_URL}/voyages`)
    if (!voyagesRes.ok) {
      throw new Error(`HTTP ${voyagesRes.status}: Failed to load voyages data`)
    }
    const voyagesData: IVoyage[] = await voyagesRes.json()

    const folders = voyagesData.map((voyage) => voyage.folder).filter((folder) => folder !== '')
    const photosArrays = await Promise.all(
      folders.map((folder) =>
        loadPhotosFromAPI(folder).catch((error) => {
          console.warn(`Failed to load photos for folder ${folder}:`, error)
          return []
        })
      )
    )
    return photosArrays.flat()
  } catch (error) {
    console.error('Erreur lors du chargement des photos:', error)
    return []
  }
}

/**
 * Transforme une photo locale en utilisant Cloudinary
 * Utile pour appliquer les transformations Cloudinary aux images locales
 */
export function transformLocalPhotoUrl(
  photoUrl: string,
  transformation: 'thumbnail' | 'medium' | 'large' | 'fullSize' = 'fullSize'
): string {
  // Si c'est déjà une URL Cloudinary, retourner telle quelle
  if (photoUrl.includes('cloudinary.com')) {
    return photoUrl
  }

  // Vous pouvez ensuite migrer les photos locales vers Cloudinary
  // et mettre à jour cette fonction
  return photoUrl
}

/**
 * Crée une URL Cloudinary pour une image stockée sur Cloudinary
 * @param publicId - L'ID public Cloudinary de l'image
 * @param transformation - Le type de transformation à appliquer
 * @returns L'URL Cloudinary complète
 */
export function getCloudinaryImageUrl(
  publicId: string,
  transformation: 'thumbnail' | 'medium' | 'large' | 'fullSize' = 'fullSize'
): string {
  return CloudinaryService.getImageUrl(publicId, transformation)
}

/**
 * Prépare les données d'une photo pour être stockée avec Cloudinary
 * @param photoData - Les données de la photo
 * @param cloudinaryPublicId - L'ID public Cloudinary
 * @returns Les données mises à jour
 */
export function createPhotoWithCloudinary(
  photoData: Omit<IPhoto, 'thumb' | 'full'>,
  cloudinaryPublicId: string
): IPhoto {
  return {
    ...photoData,
    thumb: CloudinaryService.getImageUrl(cloudinaryPublicId, 'thumbnail'),
    full: CloudinaryService.getImageUrl(cloudinaryPublicId, 'fullSize')
  }
}
