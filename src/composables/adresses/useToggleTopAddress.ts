import { ref } from 'vue'
import useToast from '../utils/useToast'
import { setTopAddress } from '@/services/adressesService'
import bus from '@/bus/EventBus'
import EventBusName from '@/bus/EventBusName'
import { usePlanStore } from '@/stores/planStore'

export const useToggleTopAddress = () => {
  const toast = useToast()
  const planStore = usePlanStore()
  const isLoading = ref(false)

  const toggleTopAddress = async (id: number, isTopAddress: boolean): Promise<boolean> => {
    isLoading.value = true
    try {
      await setTopAddress(id, isTopAddress)
      toast.displaySuccess({
        message: isTopAddress ? 'Adresse affichée sur votre vitrine !' : 'Adresse retirée de votre vitrine.',
        hideCloseButton: true
      })
      bus.emit(EventBusName.TRIGGER_RELOAD_ADRESSES)
      return true
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err)
      const isFull = (err as { reason?: string })?.reason === 'top_addresses_full'
      toast.displayError({
        message: errorMessage,
        premiumHint: isFull && !planStore.isPremium ? 'Vous pouvez ajouter plus d\'adresses à votre vitrine en passant' : undefined
      })
      return false
    } finally {
      isLoading.value = false
    }
  }

  return { toggleTopAddress, isLoading }
}
