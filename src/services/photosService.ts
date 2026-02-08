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
  try {
    const [marseille, turin] = await Promise.all([loadMarseillePhotos(), loadTurinPhotos()])
    return [...marseille, ...turin]
  } catch (error) {
    console.error('Erreur lors du chargement des photos:', error)
    return []
  }
}
