import type { IPhoto } from '@/interfaces/Photo'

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
  const folders = [
    '2025-08-levant',
    '2025-09-turin',
    '2025-11-besancon',
    '2025-11-marseille',
    '2025-12-marrakech',
    '2025-12-turin'
  ]

  try {
    const photosArrays = await Promise.all(folders.map((folder) => loadSpecificFolderPhotos(folder)))
    return photosArrays.flat()
  } catch (error) {
    console.error('Erreur lors du chargement des photos:', error)
    return []
  }
}
