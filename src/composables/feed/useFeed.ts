import { feedService, type IFeedItem } from '@/services/feedService'
import { ref } from 'vue'
import useToast from '../utils/useToast'

// Publications chargées par page : les suivantes arrivent au scroll (ExplorePage.vue).
const PAGE_SIZE = 10

// Filtres du fil (pastilles) : tout, albums, photos à la une, ou seulement mes abonnements.
export type IFeedFilter = 'all' | 'albums' | 'photos' | 'following'

const filterParams = (filter: IFeedFilter) =>
  filter === 'albums' || filter === 'photos' ? { type: filter } : filter === 'following' ? { following: true } : {}

export const useFeed = () => {
  const toast = useToast()
  const isLoading = ref(false)
  const items = ref<IFeedItem[]>([])
  const total = ref(0)
  const filter = ref<IFeedFilter>('all')

  const hasMore = () => items.value.length < total.value

  const load = async () => {
    isLoading.value = true
    try {
      const result = await feedService.getFeed({ limit: PAGE_SIZE, offset: 0, ...filterParams(filter.value) })
      items.value = result.items
      total.value = result.total
    } catch (err) {
      toast.displayError({ message: `Erreur lors du chargement du fil d'actualité: ${err instanceof Error ? err.message : String(err)}` })
    } finally {
      isLoading.value = false
    }
  }

  const loadMore = async () => {
    if (isLoading.value || !hasMore()) return
    isLoading.value = true
    try {
      const result = await feedService.getFeed({ limit: PAGE_SIZE, offset: items.value.length, ...filterParams(filter.value) })
      items.value = [...items.value, ...result.items]
      total.value = result.total
    } catch (err) {
      toast.displayError({ message: `Erreur lors du chargement du fil d'actualité: ${err instanceof Error ? err.message : String(err)}` })
    } finally {
      isLoading.value = false
    }
  }

  // Nouveau filtre : le fil repart du début.
  const setFilter = async (value: IFeedFilter) => {
    if (value === filter.value) return
    filter.value = value
    items.value = []
    total.value = 0
    await load()
  }

  return { isLoading, items, total, filter, hasMore, load, loadMore, setFilter }
}
