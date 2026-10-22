import { isAxiosError } from 'axios'
import { ref } from 'vue'
import useToast from '../utils/useToast'
import { addressListsService } from '@/services/addressListsService'

export const useAddAddressToList = () => {
  const toast = useToast()
  const isLoading = ref(false)

  const addAddressToList = async (listId: number, addressId: number): Promise<boolean> => {
    isLoading.value = true
    try {
      await addressListsService.addItem(listId, addressId)
      toast.displaySuccess({ message: 'Adresse ajoutée à la liste !', hideCloseButton: true })
      return true
    } catch (err) {
      // Message du serveur (ex. lieu déjà dans la liste, ajouté par quelqu'un d'autre).
      const serverMessage = isAxiosError<{ error?: string }>(err) ? err.response?.data?.error : undefined
      toast.displayError({ message: serverMessage || (err instanceof Error ? err.message : String(err)) })
      return false
    } finally {
      isLoading.value = false
    }
  }

  return { addAddressToList, isLoading }
}
