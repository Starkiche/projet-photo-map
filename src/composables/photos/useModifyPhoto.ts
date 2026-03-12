import type { IPhoto } from '@/interfaces/IPhoto'
import { ref } from 'vue'
import useToast from '../utils/useToast'
import { modifyPhotoEndpoint } from '@/services/photosService'

export const useModifyPhoto = () => {
  const toast = useToast()
  const isLoading = ref(false)
  const error = ref<string | null>(null)

  const modifyPhoto = async (photo: IPhoto, folder: string, data: IPhoto): Promise<void> => {
    isLoading.value = true
    error.value = null

    try {
      await modifyPhotoEndpoint(photo.id, folder, data)
      toast.displaySuccess({ message: 'Photo modifiée avec succès !', hideCloseButton: true })
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err)
      error.value = errorMessage
      console.error('❌ Erreur lors de la modification de la photo:', errorMessage)
      toast.displayError({
        message: `Erreur lors de la modification de la photo: ${errorMessage}`
      })
      throw err
    } finally {
      isLoading.value = false
    }
  }

  return { modifyPhoto, isLoading, error }
}
