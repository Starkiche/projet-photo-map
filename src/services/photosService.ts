import type { IPhoto } from '@/interfaces/IPhoto'

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api'

/**
 * Charge les photos d'un dossier spécifique
 * @param folder - Le dossier du voyage
 * @returns Les photos du dossier
 */
export async function loadPhotosFromFolder(folder: string): Promise<IPhoto[]> {
  const url = `${API_BASE_URL}/photos/${folder}`
  const response = await fetch(url)
  return response.json()
}
