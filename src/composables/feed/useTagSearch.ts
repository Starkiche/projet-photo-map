import { feedService, type IFeedPhoto } from '@/services/feedService'
import { getPopularPhotoTags } from '@/services/photosService'
import { ref } from 'vue'
import useToast from '../utils/useToast'

const PAGE_SIZE = 18

const normalize = (tags: string[]) => [...new Set(tags.map((t) => t.trim().toLowerCase()).filter(Boolean))]

export const useTagSearch = () => {
  const toast = useToast()
  const isLoading = ref(false)
  const isLoadingPopularTags = ref(false)
  const photos = ref<IFeedPhoto[]>([])
  const total = ref(0)
  const popularTags = ref<string[]>([])
  // Combinaison de tags actuellement recherchée (résultat AND — une photo doit porter tous ces
  // tags), pas juste un seul.
  const activeTags = ref<string[]>([])

  const hasMore = () => photos.value.length < total.value

  const loadPopularTags = async () => {
    isLoadingPopularTags.value = true
    popularTags.value = await getPopularPhotoTags()
    isLoadingPopularTags.value = false
  }

  const search = async (tags: string[]) => {
    const cleaned = normalize(tags)
    activeTags.value = cleaned
    if (cleaned.length === 0) {
      photos.value = []
      total.value = 0
      return
    }
    isLoading.value = true
    try {
      const result = await feedService.getPhotosByTag({ tags: cleaned, limit: PAGE_SIZE, offset: 0 })
      photos.value = result.photos
      total.value = result.total
    } catch (err) {
      toast.displayError({ message: `Erreur lors de la recherche par tags: ${err instanceof Error ? err.message : String(err)}` })
    } finally {
      isLoading.value = false
    }
  }

  const loadMore = async () => {
    if (isLoading.value || !hasMore() || activeTags.value.length === 0) return
    isLoading.value = true
    try {
      const result = await feedService.getPhotosByTag({ tags: activeTags.value, limit: PAGE_SIZE, offset: photos.value.length })
      photos.value = [...photos.value, ...result.photos]
      total.value = result.total
    } catch (err) {
      toast.displayError({ message: `Erreur lors de la recherche par tags: ${err instanceof Error ? err.message : String(err)}` })
    } finally {
      isLoading.value = false
    }
  }

  return { isLoading, isLoadingPopularTags, photos, total, popularTags, activeTags, hasMore, loadPopularTags, search, loadMore }
}
