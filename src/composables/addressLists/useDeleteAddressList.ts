import { ref } from 'vue'
import useToast from '../utils/useToast'
import { addressListsService } from '@/services/addressListsService'

export const useDeleteAddressList = () => {
  const toast = useToast()
  const isLoading = ref(false)

  const deleteAddressList = async (id: number): Promise<boolean> => {
    isLoading.value = true
    try {
      await addressListsService.remove(id)
      toast.displaySuccess({ message: 'Liste supprimée.', hideCloseButton: true })
      return true
    } catch (err) {
      toast.displayError({ message: err instanceof Error ? err.message : String(err) })
      return false
    } finally {
      isLoading.value = false
    }
  }

  return { deleteAddressList, isLoading }
}
