import { feedService, type IFeedItem } from '@/services/feedService'
import { ref } from 'vue'
import useToast from '../utils/useToast'

// Publications chargées par page : les suivantes arrivent au scroll (ExplorePage.vue).
const PAGE_SIZE = 10

export const useFeed = () => {
  const toast = useToast()
  const isLoading = ref(false)
  const items = ref<IFeedItem[]>([])
  const total = ref(0)

  const hasMore = () => items.value.length < total.value

  const load = async () => {
    isLoading.value = true
    try {
      const result = await feedService.getFeed({ limit: PAGE_SIZE, offset: 0 })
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
      const result = await feedService.getFeed({ limit: PAGE_SIZE, offset: items.value.length })
      items.value = [...items.value, ...result.items]
      total.value = result.total
    } catch (err) {
      toast.displayError({ message: `Erreur lors du chargement du fil d'actualité: ${err instanceof Error ? err.message : String(err)}` })
    } finally {
      isLoading.value = false
    }
  }

  return { isLoading, items, total, hasMore, load, loadMore }
}
