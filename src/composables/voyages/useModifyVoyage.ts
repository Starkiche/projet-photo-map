import { ref } from 'vue'
import useToast from '../utils/useToast'
import { modifyVoyageEndpoint } from '@/services/voyageService'
import type { IVoyage } from '@/views/voyagesPage/interfaces/IVoyage'

export const useModifyVoyage = () => {
  const toast = useToast()
  const isLoading = ref(false)
  const error = ref<string | null>(null)

  const modifyVoyage = async (data: IVoyage): Promise<IVoyage> => {
    isLoading.value = true
    error.value = null

    try {
      const updated = await modifyVoyageEndpoint(data)
      toast.displaySuccess({ message: 'Voyage modifié avec succès !', hideCloseButton: true })
      return updated
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err)
      error.value = errorMessage
      console.error('❌ Erreur lors de la modification du voyage:', errorMessage)
      toast.displayError({
        message: `Erreur lors de la modification du voyage: ${errorMessage}`
      })
      throw err
    } finally {
      isLoading.value = false
    }
  }

  return { modifyVoyage, isLoading, error }
}
