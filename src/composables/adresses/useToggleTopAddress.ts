import { ref } from 'vue'
import useToast from '../utils/useToast'
import { setTopAddress } from '@/services/adressesService'
import bus from '@/bus/EventBus'
import EventBusName from '@/bus/EventBusName'

export const useToggleTopAddress = () => {
  const toast = useToast()
  const isLoading = ref(false)

  const toggleTopAddress = async (id: number, isTopAddress: boolean): Promise<boolean> => {
    isLoading.value = true
    try {
      await setTopAddress(id, isTopAddress)
      toast.displaySuccess({
        message: isTopAddress ? 'Adresse ajoutée à vos top adresses !' : 'Adresse retirée de vos top adresses.',
        hideCloseButton: true
      })
      bus.emit(EventBusName.TRIGGER_RELOAD_ADRESSES)
      return true
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err)
      toast.displayError({ message: errorMessage })
      return false
    } finally {
      isLoading.value = false
    }
  }

  return { toggleTopAddress, isLoading }
}
