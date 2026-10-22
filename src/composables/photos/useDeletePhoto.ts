import type { IPhoto } from '@/interfaces/IPhoto'
import { deletePhotoEndpoint } from '@/services/photosService'
import { ref } from 'vue'
import useToast from '../utils/useToast'

export const useDeletePhoto = () => {
  const toast = useToast()
  const isLoading = ref(false)
  const error = ref<string | null>(null)

  const deletePhoto = async (photo: IPhoto, folder: string): Promise<void> => {
    isLoading.value = true
    error.value = null

    // Vidéo ou photo : messages adaptés.
    const isVideo = photo.type === 'video'
    try {
      await deletePhotoEndpoint(photo.id, folder)
      toast.displaySuccess({ message: isVideo ? 'Vidéo supprimée avec succès !' : 'Photo supprimée avec succès !', hideCloseButton: true })
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err)
      error.value = errorMessage
      console.error(`❌ Erreur lors de la suppression de la ${isVideo ? 'vidéo' : 'photo'}:`, errorMessage)
      toast.displayError({
        message: `Erreur lors de la suppression de la ${isVideo ? 'vidéo' : 'photo'} : ${errorMessage}`
      })
      throw err
    } finally {
      isLoading.value = false
    }
  }

  return { deletePhoto, isLoading, error }
}
