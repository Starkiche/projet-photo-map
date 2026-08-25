import { addressListsService } from '@/services/addressListsService'
import type { IAddressListDetail } from '@/views/addressListsPage/interfaces/IAddressList'
import type { IAddressListItem } from '@/views/addressListsPage/interfaces/IAddressListItem'
import { ref } from 'vue'
import useToast from '../utils/useToast'

export const useAddressListDetail = () => {
  const toast = useToast()
  const isLoading = ref(false)
  const list = ref<IAddressListDetail | null>(null)
  const items = ref<IAddressListItem[]>([])

  const load = async (id: number) => {
    isLoading.value = true
    try {
      const [listResult, itemsResult] = await Promise.all([addressListsService.getById(id), addressListsService.listItems(id)])
      list.value = listResult
      items.value = itemsResult
    } catch (err) {
      toast.displayError({ message: `Erreur lors du chargement de la liste: ${err instanceof Error ? err.message : String(err)}` })
    } finally {
      isLoading.value = false
    }
  }

  return { isLoading, list, items, load }
}
