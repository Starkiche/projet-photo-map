import { addPhotosToVoyageEndpoint } from '@/services/voyageService'
import { ref } from 'vue'
import useToast from '../utils/useToast'

export const useAddPhotosToVoyage = () => {
  const toast = useToast()
  const isLoading = ref(false)
  const error = ref<string | null>(null)

  const addPhotosToVoyage = async (voyageId: number, photos: File[]): Promise<void> => {
    isLoading.value = true
    error.value = null

    try {
      const formData = new FormData()

      photos.forEach((file) => {
        formData.append('photos', file)
      })
      await addPhotosToVoyageEndpoint(voyageId, formData)
      toast.displaySuccess({ message: 'Photos ajoutées avec succès !', hideCloseButton: true })
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err)
      error.value = errorMessage
      console.error("❌ Erreur lors de l'ajout des photos:", errorMessage)
      toast.displayError({
        message: `Erreur lors de l'ajout des photos: ${errorMessage}`
      })
      throw err
    } finally {
      isLoading.value = false
    }
  }

  return { addPhotosToVoyage, isLoading, error }
}
