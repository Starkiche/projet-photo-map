import { ref } from 'vue'
import useToast from '../utils/useToast'
import { addressListsService } from '@/services/addressListsService'

export const useUpdateAddressListZoom = () => {
  const toast = useToast()
  const isLoading = ref(false)

  const updateDefaultZoom = async (id: number, zoom: number): Promise<boolean> => {
    isLoading.value = true
    try {
      await addressListsService.updateDefaultZoom(id, zoom)
      toast.displaySuccess({ message: 'Zoom par défaut enregistré.', hideCloseButton: true })
      return true
    } catch (err) {
      toast.displayError({ message: err instanceof Error ? err.message : String(err) })
      return false
    } finally {
      isLoading.value = false
    }
  }

  return { updateDefaultZoom, isLoading }
}
