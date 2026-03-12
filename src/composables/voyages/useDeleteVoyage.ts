import bus from '@/bus/EventBus'
import EventBusName from '@/bus/EventBusName'
import { deleteVoyageEndpoint } from '@/services/voyageService'
import { ref } from 'vue'
import useToast from '../utils/useToast'

export const useDeleteVoyage = () => {
  const toast = useToast()
  const isLoading = ref(false)
  const error = ref<string | null>(null)

  const deleteVoyage = async (voyageId: number, voyageTitle: string): Promise<void> => {
    const confirmed = confirm(`Êtes-vous sûr de vouloir supprimer le voyage "${voyageTitle}" ?`)
    if (!confirmed) {
      return
    }

    isLoading.value = true
    error.value = null

    try {
      await deleteVoyageEndpoint(voyageId)

      toast.displaySuccess({
        message: `Voyage "${voyageTitle}" supprimé avec succès !`,
        hideCloseButton: true
      })

      bus.emit(EventBusName.TRIGGER_SEARCH_VOYAGES)
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err)
      error.value = errorMessage
      console.error('❌ Erreur lors de la suppression du voyage:', errorMessage)
      toast.displayError({
        message: `Erreur lors de la suppression: ${errorMessage}`
      })
      throw err
    } finally {
      isLoading.value = false
    }
  }

  return { deleteVoyage, isLoading, error }
}
