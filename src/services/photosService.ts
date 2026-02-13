import type { IPhoto } from '@/interfaces/Photo'
import type { IVoyage } from '@/views/voyagesPage/interfaces/IVoyage'

export async function loadMarseillePhotos(): Promise<IPhoto[]> {
  const res = await fetch('/photos/2025-11-marseille/dataPhotos.json')
  return res.json()
}

export async function loadTurinPhotos(): Promise<IPhoto[]> {
  const res = await fetch('/photos/2025-12-turin/dataPhotos.json')
  return res.json()
}

export async function loadSpecificFolderPhotos(folder: string): Promise<IPhoto[]> {
  const res = await fetch(`/photos/${folder}/dataPhotos.json`)
  return res.json()
}

export async function loadPhotosFromAllFolders(): Promise<IPhoto[]> {
  try {
    const voyagesRes = await fetch('/voyages/dataVoyages.json')
    const voyagesData: IVoyage[] = await voyagesRes.json()

    const folders = voyagesData.map((voyage) => voyage.folder).filter((folder) => folder !== '')
    const photosArrays = await Promise.all(folders.map((folder) => loadSpecificFolderPhotos(folder)))
    return photosArrays.flat()
  } catch (error) {
    console.error('Erreur lors du chargement des photos:', error)
    return []
  }
}
