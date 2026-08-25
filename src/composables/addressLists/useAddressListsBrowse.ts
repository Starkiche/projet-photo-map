import { addressListsService } from '@/services/addressListsService'
import type { IAddressList } from '@/views/addressListsPage/interfaces/IAddressList'
import { ref } from 'vue'
import useToast from '../utils/useToast'

const PAGE_SIZE = 12

export const useAddressListsBrowse = () => {
  const toast = useToast()
  const isLoading = ref(false)
  const lists = ref<IAddressList[]>([])
  const total = ref(0)
  const query = ref('')

  const hasMore = () => lists.value.length < total.value

  const load = async () => {
    isLoading.value = true
    try {
      const result = await addressListsService.browse({ search: query.value || undefined, limit: PAGE_SIZE, offset: 0 })
      lists.value = result.items
      total.value = result.total
    } catch (err) {
      toast.displayError({ message: `Erreur lors du chargement des listes: ${err instanceof Error ? err.message : String(err)}` })
    } finally {
      isLoading.value = false
    }
  }

  const search = async (q: string) => {
    query.value = q
    await load()
  }

  const loadMore = async () => {
    if (isLoading.value || !hasMore()) return
    isLoading.value = true
    try {
      const result = await addressListsService.browse({ search: query.value || undefined, limit: PAGE_SIZE, offset: lists.value.length })
      lists.value = [...lists.value, ...result.items]
      total.value = result.total
    } catch (err) {
      toast.displayError({ message: `Erreur lors du chargement des listes: ${err instanceof Error ? err.message : String(err)}` })
    } finally {
      isLoading.value = false
    }
  }

  return { isLoading, lists, total, hasMore, load, search, loadMore }
}
