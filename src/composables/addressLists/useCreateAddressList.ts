import { ref } from 'vue'
import useToast from '../utils/useToast'
import { addressListsService } from '@/services/addressListsService'
import type { IAddressListContributionScope } from '@/views/addressListsPage/interfaces/IAddressList'

export const useCreateAddressList = () => {
  const toast = useToast()
  const isLoading = ref(false)

  const createAddressList = async (data: {
    title: string
    description?: string
    contributionScope: IAddressListContributionScope
  }): Promise<number | null> => {
    isLoading.value = true
    try {
      const { id } = await addressListsService.create(data)
      toast.displaySuccess({ message: 'Liste créée !', hideCloseButton: true })
      return id
    } catch (err) {
      toast.displayError({ message: err instanceof Error ? err.message : String(err) })
      return null
    } finally {
      isLoading.value = false
    }
  }

  return { createAddressList, isLoading }
}
