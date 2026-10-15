import { addPhotosToVoyageEndpoint } from '@/services/voyageService'
import { ref } from 'vue'
import useToast from '../utils/useToast'
import { chunkFiles } from './useCreateVoyage'

export const useAddPhotosToVoyage = () => {
  const toast = useToast()
  const isLoading = ref(false)
  const error = ref<string | null>(null)

  // Envoi par lots (cf. PHOTO_UPLOAD_BATCH_SIZE dans useCreateVoyage.ts) : un gros envoi d'un seul
  // coup peut épuiser la mémoire du serveur de prod. Un lot en échec n'empêche pas les suivants.
  const addPhotosToVoyage = async (voyageId: number, photos: File[]): Promise<void> => {
    isLoading.value = true
    error.value = null

    let failedPhotos = 0
    let lastError: unknown = null
    try {
      for (const batch of chunkFiles(photos)) {
        try {
          const formData = new FormData()
          batch.forEach((file) => formData.append('photos', file))
          await addPhotosToVoyageEndpoint(voyageId, formData)
        } catch (batchError) {
          console.error("❌ Lot de photos non envoyé:", batchError)
          failedPhotos += batch.length
          lastError = batchError
        }
      }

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

  return { addPhotosToVoyage, isLoading, error }
}
