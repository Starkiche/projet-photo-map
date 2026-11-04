import { feedService, type IFeedPhoto } from '@/services/feedService'
import { getPopularPhotoTags } from '@/services/photosService'
import { ref } from 'vue'
import useToast from '../utils/useToast'

// Recherche par thème (Explorer) : sans tag choisi, photos taguées au hasard (tous thèmes
// confondus) ; avec des tags, les photos qui les portent tous. Pages de 15, chargées au défilement.
export const TAG_SEARCH_PAGE_SIZE = 15

const normalize = (tags: string[]) => [...new Set(tags.map((t) => t.trim().toLowerCase()).filter(Boolean))]

// Graine du tirage au hasard : nouvelle à chaque visite de l'onglet, la même pour toutes ses pages.
const newSeed = () => Math.random().toString(36).slice(2, 12)

export const useTagSearch = () => {
  const toast = useToast()
  const isLoading = ref(false)
  const isLoadingPopularTags = ref(false)
  const photos = ref<IFeedPhoto[]>([])
  const total = ref(0)
  const popularTags = ref<string[]>([])
  // Combinaison de tags actuellement recherchée (résultat AND — une photo doit porter tous ces
  // tags), pas juste un seul. Vide : tirage au hasard.
  const activeTags = ref<string[]>([])
  let randomSeed = newSeed()
  // Requête la plus récente : une réponse plus ancienne (tags changés entre-temps) est ignorée.
  let requestId = 0

  const hasMore = () => photos.value.length < total.value

  const loadPopularTags = async () => {
    isLoadingPopularTags.value = true
    popularTags.value = await getPopularPhotoTags()
    isLoadingPopularTags.value = false
  }

  const fetchPage = async (offset: number) => {
    const id = ++requestId
    isLoading.value = true
    try {
      const result = await feedService.getPhotosByTag({
        tags: activeTags.value,
        limit: TAG_SEARCH_PAGE_SIZE,
        offset,
        ...(activeTags.value.length === 0 ? { randomSeed } : {})
      })
      if (id !== requestId) return
      photos.value = offset === 0 ? result.photos : [...photos.value, ...result.photos]
      total.value = result.total
    } catch (err) {
      if (id === requestId) toast.displayError({ message: `Erreur lors de la recherche par tags: ${err instanceof Error ? err.message : String(err)}` })
    } finally {
      if (id === requestId) isLoading.value = false
    }
  }

  // Nouvelle recherche (aucun tag : nouveau tirage au hasard).
  const search = async (tags: string[]) => {
    activeTags.value = normalize(tags)
    if (activeTags.value.length === 0) randomSeed = newSeed()
    photos.value = []
    total.value = 0
    await fetchPage(0)
  }

  const loadMore = async () => {
    if (isLoading.value || !hasMore()) return
    await fetchPage(photos.value.length)
  }

  return { isLoading, isLoadingPopularTags, photos, total, popularTags, activeTags, hasMore, loadPopularTags, search, loadMore }
}
