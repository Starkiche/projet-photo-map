import { ref } from 'vue'
import useToast from '../utils/useToast'
import { deleteAddress } from '@/services/adressesService'
import bus from '@/bus/EventBus'
import EventBusName from '@/bus/EventBusName'

export const useDeleteAdresse = () => {
  const toast = useToast()
  const isLoading = ref(false)
  const error = ref<string | null>(null)

  const deleteAdresse = async (id: number): Promise<void> => {
    try {
      isLoading.value = true
      error.value = null
      await deleteAddress(id)
      toast.displaySuccess({ message: 'Adresse supprimée avec succès !', hideCloseButton: true })
      bus.emit(EventBusName.TRIGGER_RELOAD_ADRESSES)
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err)
      error.value = errorMessage
      toast.displayError({ message: `Erreur suppression de l'adresse: ${errorMessage}` })
      throw new Error(`Erreur suppression de l'adresse: ${errorMessage}`)
    } finally {
      isLoading.value = false
    }
  }

  return { deleteAdresse, isLoading, error }
}
