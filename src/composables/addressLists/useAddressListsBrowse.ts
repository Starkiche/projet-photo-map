import { addressListsService, type IAddressListsSort } from '@/services/addressListsService'
import type { IAddressList } from '@/views/addressListsPage/interfaces/IAddressList'
import { ref } from 'vue'
import useToast from '../utils/useToast'

// Explorer › Adresses de la communauté : une page de listes à la fois (pages numérotées), triées
// (plus récentes par défaut) et filtrées par titre.
export const ADDRESS_LISTS_PAGE_SIZE = 12

export const useAddressListsBrowse = () => {
  const toast = useToast()
  const isLoading = ref(false)
  const lists = ref<IAddressList[]>([])
  const total = ref(0)
  const query = ref('')
  const page = ref(1)
  const sort = ref<IAddressListsSort>('recent')

  const load = async () => {
    isLoading.value = true
    try {
      const result = await addressListsService.browse({
        search: query.value || undefined,
        sort: sort.value,
        limit: ADDRESS_LISTS_PAGE_SIZE,
        offset: (page.value - 1) * ADDRESS_LISTS_PAGE_SIZE
      })
      lists.value = result.items
      total.value = result.total
    } catch (err) {
      toast.displayError({ message: `Erreur lors du chargement des listes: ${err instanceof Error ? err.message : String(err)}` })
    } finally {
      isLoading.value = false
    }
  }

  // Nouvelle recherche ou nouveau tri : retour à la 1re page.
  const search = async (q: string) => {
    query.value = q
    page.value = 1
    await load()
  }

  const setSort = async (value: IAddressListsSort) => {
    if (value === sort.value) return
    sort.value = value
    page.value = 1
    await load()
  }

  const goToPage = async (value: number) => {
    page.value = value
    await load()
  }

  return { isLoading, lists, total, page, sort, load, search, setSort, goToPage }
}
