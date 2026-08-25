import { ref } from 'vue'
import useToast from '../utils/useToast'
import { addressListsService } from '@/services/addressListsService'

export const useUpdateAddressListDescription = () => {
  const toast = useToast()
  const isLoading = ref(false)

  const updateDescription = async (id: number, description: string): Promise<boolean> => {
    isLoading.value = true
    try {
      await addressListsService.updateDescription(id, description)
      toast.displaySuccess({ message: 'Description mise à jour.', hideCloseButton: true })
      return true
    } catch (err) {
      toast.displayError({ message: err instanceof Error ? err.message : String(err) })
      return false
    } finally {
      isLoading.value = false
    }
  }

  return { updateDescription, isLoading }
}
