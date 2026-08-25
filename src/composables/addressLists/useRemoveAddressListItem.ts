import { ref } from 'vue'
import useToast from '../utils/useToast'
import { addressListsService } from '@/services/addressListsService'

export const useRemoveAddressListItem = () => {
  const toast = useToast()
  const isLoading = ref(false)

  const removeAddressListItem = async (listId: number, itemId: number): Promise<boolean> => {
    isLoading.value = true
    try {
      await addressListsService.removeItem(listId, itemId)
      toast.displaySuccess({ message: 'Adresse retirée de la liste.', hideCloseButton: true })
      return true
    } catch (err) {
      toast.displayError({ message: err instanceof Error ? err.message : String(err) })
      return false
    } finally {
      isLoading.value = false
    }
  }

  return { removeAddressListItem, isLoading }
}
