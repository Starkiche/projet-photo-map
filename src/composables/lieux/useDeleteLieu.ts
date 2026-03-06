import { deleteLieu } from '@/services/lieuxService'
import useToast from '../utils/useToast'
import { ref } from 'vue'

export const useDeleteLieu = () => {
  const toast = useToast()
  const isLoading = ref(false)

  const removeLieu = async (id: number): Promise<void> => {
    isLoading.value = true
    try {
      await deleteLieu(id)
      toast.displaySuccess({ message: 'Informations du lieu supprimées avec succès !', hideCloseButton: true })
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err)
      toast.displayError({ message: `Erreur lors de la suppression : ${errorMessage}` })
      throw err
    } finally {
      isLoading.value = false
    }
  }

  return { removeLieu, isLoading }
}
