export interface IPhoto {
  id: number
  title: string
  thumb: string
  full: string
  latitude: number
  longitude: number
  size: number // taille en Mo
  date: string // format ISO ou "YYYY-MM-DD"
  time?: string
  isDisplayedOnHomePage: boolean
  cameraModel: string
  largeurPX: number //en pixel
  longueurPX: number
}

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
