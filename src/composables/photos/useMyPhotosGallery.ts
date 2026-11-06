import { photoFolderOf } from '@/composables/photos/photoFolder'
import type { IPhoto } from '@/interfaces/IPhoto'
import { loadMyPhotosByIds, loadMyPhotosIndex, type IMyPhotosFilter } from '@/services/photosService'
import { ref, shallowReactive, shallowRef } from 'vue'

// Plafond d'un appel de détail (cf. MY_PHOTOS_PAGE_MAX, backend/src/routes/voyages.ts).
const PAGE_SIZE = 300

// Données de la page « Toutes mes photos » : la liste légère de toutes les photos (id + date,
// chargée une fois), et le détail des photos déjà affichées, chargé au fur et à mesure.
export const useMyPhotosGallery = () => {
  const ids = shallowRef<number[]>([])
  const dates = shallowRef<string[]>([])
  // Détail par photos.id (dbId) ; réactif clé par clé : une case ne se redessine qu'à l'arrivée de sa photo.
  const photos = shallowReactive(new Map<number, IPhoto>())
  const isLoading = ref(true)
  const hasError = ref(false)
  const pending = new Set<number>()

  // Requête la plus récente : une réponse plus ancienne (filtre changé entre-temps) est ignorée.
  let indexRequest = 0
  const loadIndex = async (filter: IMyPhotosFilter = {}) => {
    const request = ++indexRequest
    isLoading.value = true
    hasError.value = false
    try {
      const index = await loadMyPhotosIndex(filter)
      if (request !== indexRequest) return
      ids.value = index.ids
      dates.value = index.dates
    } catch {
      if (request === indexRequest) hasError.value = true
    } finally {
      if (request === indexRequest) isLoading.value = false
    }
  }

  // Charge le détail des photos demandées qui ne le sont pas déjà (ni en cours).
  const ensureLoaded = async (wanted: number[]) => {
    const missing = wanted.filter((id) => !photos.has(id) && !pending.has(id))
    if (!missing.length) return
    missing.forEach((id) => pending.add(id))
    const chunks: number[][] = []
    for (let i = 0; i < missing.length; i += PAGE_SIZE) chunks.push(missing.slice(i, i + PAGE_SIZE))
    await Promise.all(
      chunks.map(async (chunk) => {
        try {
          for (const photo of await loadMyPhotosByIds(chunk)) if (photo.dbId) photos.set(photo.dbId, photo)
        } catch {
          // Case laissée grise : redemandée au prochain arrêt du défilement.
        } finally {
          chunk.forEach((id) => pending.delete(id))
        }
      })
    )
  }

  // Photos qui ne sont plus à moi (supprimées) : retirées de la grille.
  const removePhotos = (dbIds: number[]) => {
    const removed = new Set(dbIds)
    dbIds.forEach((id) => photos.delete(id))
    const keep = ids.value.map((id) => !removed.has(id))
    ids.value = ids.value.filter((_, i) => keep[i])
    dates.value = dates.value.filter((_, i) => keep[i])
  }

  // Photos toujours à moi mais changées côté serveur (déplacées : nouvel album, nouveau numéro) :
  // détail oublié, redemandé au prochain chargement des photos à l'écran.
  const forgetPhotos = (dbIds: number[]) => dbIds.forEach((id) => photos.delete(id))

  // Modifie le détail déjà chargé de certaines photos (ex. nouvelle visibilité).
  const patchPhotos = (dbIds: number[], patch: Partial<IPhoto>) => {
    for (const id of dbIds) {
      const photo = photos.get(id)
      if (photo) photos.set(id, { ...photo, ...patch })
    }
  }

  const findByFolderAndId = (folder: string, photoId: number): number =>
    ids.value.findIndex((dbId) => {
      const photo = photos.get(dbId)
      return !!photo && photo.id === photoId && photoFolderOf(photo) === folder
    })

  // Photo déplacée depuis le visualiseur : il émet PHOTO_MOVED puis PHOTO_DELETED (pour la page
  // de l'album d'origine) ; ici elle reste à moi, seul son détail est à relire.
  const movedFromViewer = new Set<string>()
  const onPhotoMoved = (folder: string, photoId: number) => {
    movedFromViewer.add(`${folder}/${photoId}`)
  }

  // Photo supprimée depuis le visualiseur.
  const onPhotoDeleted = (folder: string, photoId: number) => {
    const dbId = ids.value[findByFolderAndId(folder, photoId)]
    if (dbId === undefined) return
    if (movedFromViewer.delete(`${folder}/${photoId}`)) forgetPhotos([dbId])
    else removePhotos([dbId])
  }

  // Photo modifiée (retouche, infos…) : nouvelle version ; miniature périmée si l'image a changé.
  const onPhotoUpdated = (folder: string, photo: IPhoto) => {
    const dbId = photo.dbId ?? ids.value[findByFolderAndId(folder, photo.id)]
    const current = dbId !== undefined ? photos.get(dbId) : undefined
    if (!current || dbId === undefined) return
    const imageChanged = !!photo.url && photo.url !== current.url
    photos.set(dbId, { ...current, ...photo, ...(imageChanged && { gridThumb: undefined }) })
  }

  return {
    ids,
    dates,
    photos,
    isLoading,
    hasError,
    loadIndex,
    ensureLoaded,
    removePhotos,
    forgetPhotos,
    patchPhotos,
    onPhotoMoved,
    onPhotoDeleted,
    onPhotoUpdated
  }
}
