import bus from '@/bus/EventBus'
import EventBusName from '@/bus/EventBusName'
import useToast from '../utils/useToast'
import { addPhotosToVoyageEndpoint, createVoyageEndpoint, type SkippedUpload } from '@/services/voyageService'
import type { IVoyageCreateForm } from '@/views/voyagesPage/interfaces/IVoyageCreateForm'
import { useAlbumUploadStore } from '@/stores/albumUploadStore'
import { ref } from 'vue'

// Photos envoyées par requête. Le backend garde en mémoire tous les fichiers d'une requête
// (multer memoryStorage) avant de les redimensionner un par un : envoyer un album entier d'un coup
// (ex : 25 photos) faisait tomber l'instance de prod, faute de mémoire, en plein traitement — album
// créé sans aucune photo, et "Failed to fetch" côté navigateur. Par lots, la mémoire et la durée de
// chaque requête restent bornées.
export const PHOTO_UPLOAD_BATCH_SIZE = 5

// Raisons des photos refusées par le serveur, pour le message affiché (« format HEIC… »).
export const skippedReasons = (skipped: SkippedUpload[]): string => [...new Set(skipped.map((s) => s.reason))].join(', ')

export const chunkFiles = (files: File[], size = PHOTO_UPLOAD_BATCH_SIZE): File[][] => {
  const chunks: File[][] = []
  for (let i = 0; i < files.length; i += size) chunks.push(files.slice(i, i + size))
  return chunks
}

export const useCreateVoyage = () => {
  const toast = useToast()
  const isLoading = ref(false)
  // Progression de l'envoi des photos (affichée sur la page de création).
  const uploadedPhotos = ref(0)
  const totalPhotos = ref(0)

  const uploadStore = useAlbumUploadStore()

  const createVoyage = async (formData: IVoyageCreateForm) => {
    isLoading.value = true
    const [firstBatch = [], ...otherBatches] = chunkFiles(formData.photos)
    uploadedPhotos.value = 0
    totalPhotos.value = formData.photos.length
    // Progression visible partout dans l'appli (l'envoi continue si on quitte la page).
    const uploadKey = formData.photos.length ? uploadStore.start(formData.title || 'Nouvel album', formData.photos.length) : null
    const report = (patch: Parameters<typeof uploadStore.update>[1]) => {
      if (uploadKey !== null) uploadStore.update(uploadKey, patch)
    }

    try {
      // 1. Création de l'album avec le premier lot : la 1re photo reste la couverture, et les
      //    abonnés sont notifiés à ce moment-là, comme avant.
      const formDataToSend = new FormData()
      formDataToSend.append(
        'voyageData',
        JSON.stringify({
          title: formData.title || '',
          resume: formData.resume || '',
          countries: JSON.stringify(formData.countries || []),
          locations: JSON.stringify(formData.locations || []),
          startDate: (formData.startDate || '').replace(/\//g, '-'),
          endDate: (formData.endDate || '').replace(/\//g, '-'),
          tags: JSON.stringify(formData.tags || []),
          visibility: formData.visibility || 'public'
        })
      )
      for (const photo of firstBatch) {
        formDataToSend.append('photos', photo)
      }

      const response = await createVoyageEndpoint(formDataToSend)
      if (!response.ok) {
        const body = await response.json().catch(() => null)
        throw new Error(body?.error || `Erreur création album: ${response.statusText}`)
      }
      const result = await response.json()
      const skipped: SkippedUpload[] = [...(result?.skipped ?? [])]
      uploadedPhotos.value = firstBatch.length - skipped.length
      report({ uploaded: uploadedPhotos.value, failed: skipped.length, folder: result?.voyage?.folder })

      // 2. Lots suivants, un par un, via la route d'ajout de photos à un album existant.
      const voyageId: number | undefined = result?.voyage?.id
      let failedPhotos = skipped.length
      for (const batch of otherBatches) {
        if (!voyageId) {
          failedPhotos += batch.length
          continue
        }
        try {
          const batchData = new FormData()
          for (const photo of batch) batchData.append('photos', photo)
          const batchSkipped = (await addPhotosToVoyageEndpoint(voyageId, batchData)).skipped ?? []
          skipped.push(...batchSkipped)
          uploadedPhotos.value += batch.length - batchSkipped.length
          failedPhotos += batchSkipped.length
        } catch (batchError) {
          // L'album existe déjà : on continue avec les lots suivants, et on prévient à la fin.
          console.error("❌ Lot de photos non envoyé:", batchError)
          failedPhotos += batch.length
        }
        report({ uploaded: uploadedPhotos.value, failed: failedPhotos })
      }
      if (uploadKey !== null) uploadStore.finish(uploadKey)

      if (failedPhotos > 0) {
        toast.displayError({
          message: `Album "${formData.title}" créé, mais ${failedPhotos} photo${failedPhotos > 1 ? 's' : ''} n'${failedPhotos > 1 ? 'ont' : 'a'} pas pu être ajoutée${failedPhotos > 1 ? 's' : ''}${skipped.length ? ` (${skippedReasons(skipped)})` : ''}. Vous pouvez les ajouter depuis l'album.`
        })
      } else {
        toast.displaySuccess({ message: `Album "${formData.title}" créé avec succès !`, hideCloseButton: true })
      }
      bus.emit(EventBusName.TRIGGER_SEARCH_VOYAGES)

      return result
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error)
      console.error('❌ Erreur:', errorMessage)
      if (uploadKey !== null) uploadStore.dismiss(uploadKey)
      toast.displayError({ message: `Création album échouée: ${errorMessage}` })
      throw new Error(`Création album échouée: ${errorMessage}`)
    } finally {
      isLoading.value = false
    }
  }

  return { createVoyage, isLoading, uploadedPhotos, totalPhotos }
}
