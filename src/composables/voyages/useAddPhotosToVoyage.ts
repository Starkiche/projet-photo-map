import { addPhotosToVoyageEndpoint } from '@/services/voyageService'
import { useAlbumUploadStore } from '@/stores/albumUploadStore'
import { ref } from 'vue'
import useToast from '../utils/useToast'
import { chunkFiles } from './useCreateVoyage'

export const useAddPhotosToVoyage = () => {
  const toast = useToast()
  const isLoading = ref(false)
  const error = ref<string | null>(null)
  // Progression (modal d'ajout) ; aussi dans la barre du bas de l'appli si le modal est fermé.
  const uploaded = ref(0)
  const total = ref(0)
  const uploadKey = ref<number | null>(null)
  const uploadStore = useAlbumUploadStore()

  // Envoi par lots (cf. PHOTO_UPLOAD_BATCH_SIZE dans useCreateVoyage.ts) : un gros envoi d'un seul
  // coup peut épuiser la mémoire du serveur de prod. Un lot en échec n'empêche pas les suivants.
  const addPhotosToVoyage = async (voyageId: number, photos: File[], album?: { title: string; folder?: string }): Promise<void> => {
    isLoading.value = true
    error.value = null
    uploaded.value = 0
    total.value = photos.length
    // Masqué de la barre du bas tant que le modal est ouvert (cf. showInBackground).
    uploadKey.value = uploadStore.start(album?.title ?? 'Album', photos.length, { folder: album?.folder, hidden: true })

    let failedPhotos = 0
    let lastError: unknown = null
    try {
      for (const batch of chunkFiles(photos)) {
        try {
          const formData = new FormData()
          batch.forEach((file) => formData.append('photos', file))
          await addPhotosToVoyageEndpoint(voyageId, formData)
          uploaded.value += batch.length
        } catch (batchError) {
          console.error("❌ Lot de photos non envoyé:", batchError)
          failedPhotos += batch.length
          lastError = batchError
        }
        if (uploadKey.value !== null) uploadStore.update(uploadKey.value, { uploaded: uploaded.value, failed: failedPhotos })
      }
      if (uploadKey.value !== null) uploadStore.finish(uploadKey.value)

      if (failedPhotos === 0) {
        toast.displaySuccess({ message: 'Photos ajoutées avec succès !', hideCloseButton: true })
        return
      }

      const errorMessage = lastError instanceof Error ? lastError.message : String(lastError)
      error.value = errorMessage
      const allFailed = failedPhotos === photos.length
      toast.displayError({
        message: allFailed
          ? `Erreur lors de l'ajout des photos: ${errorMessage}`
          : `${failedPhotos} photo${failedPhotos > 1 ? 's' : ''} sur ${photos.length} n'${failedPhotos > 1 ? 'ont' : 'a'} pas pu être ajoutée${failedPhotos > 1 ? 's' : ''}: ${errorMessage}`
      })
      // Rien n'a été ajouté : même comportement qu'avant pour l'appelant (erreur levée).
      if (allFailed) throw lastError
    } finally {
      isLoading.value = false
    }
  }

  // Modal fermé pendant l'envoi : la progression passe dans la barre du bas.
  const showInBackground = () => {
    if (uploadKey.value !== null) uploadStore.update(uploadKey.value, { hidden: false })
  }
  // Envoi terminé avec le modal ouvert : rien à garder dans la barre du bas.
  const dismissUpload = () => {
    if (uploadKey.value !== null) uploadStore.dismiss(uploadKey.value)
  }

  return { addPhotosToVoyage, isLoading, error, uploaded, total, showInBackground, dismissUpload }
}
