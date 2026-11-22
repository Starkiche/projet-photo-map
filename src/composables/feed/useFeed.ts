import { feedService, type IFeedItem } from '@/services/feedService'
import { ref } from 'vue'
import useToast from '../utils/useToast'

// Publications chargées par page : les suivantes arrivent au scroll (ExplorePage.vue).
const PAGE_SIZE = 10

// Filtres du fil, indépendants : le type (liste déroulante : tout, albums, photos à la une) et
// « Mes abonnements » (bascule), combinables (le backend accepte type + following).
export type IFeedType = 'all' | 'albums' | 'photos'

const filterParams = (type: IFeedType, followingOnly: boolean) => ({
  ...(type !== 'all' ? { type } : {}),
  ...(followingOnly ? { following: true } : {})
})

// Filtres gardés le temps de la session (au niveau du module, + sessionStorage pour un
// rechargement) : on les retrouve en revenant au fil, par ex. après avoir ouvert un album.
const STORAGE_KEY = 'pm-feed-filters'
const readStoredFilters = (): { type: IFeedType; followingOnly: boolean } => {
  try {
    const raw = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? '{}')
    return {
      type: raw.type === 'albums' || raw.type === 'photos' ? raw.type : 'all',
      followingOnly: raw.followingOnly === true
    }
  } catch {
    return { type: 'all', followingOnly: false }
  }
}
const stored = readStoredFilters()
const type = ref<IFeedType>(stored.type)
const followingOnly = ref(stored.followingOnly)
const storeFilters = () => {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ type: type.value, followingOnly: followingOnly.value }))
  } catch {
    // Stockage indisponible (navigation privée…) : les filtres restent gardés en mémoire.
  }
}

export const useFeed = () => {
  const toast = useToast()
  const isLoading = ref(false)
  const items = ref<IFeedItem[]>([])
  const total = ref(0)

  const hasMore = () => items.value.length < total.value

  const load = async () => {
    isLoading.value = true
    try {
      const result = await feedService.getFeed({ limit: PAGE_SIZE, offset: 0, ...filterParams(type.value, followingOnly.value) })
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
      const result = await feedService.getFeed({ limit: PAGE_SIZE, offset: items.value.length, ...filterParams(type.value, followingOnly.value) })
      items.value = [...items.value, ...result.items]
      total.value = result.total
    } catch (err) {
      toast.displayError({ message: `Erreur lors du chargement du fil d'actualité: ${err instanceof Error ? err.message : String(err)}` })
    } finally {
      isLoading.value = false
    }
  }

  // Nouveau filtre : le fil repart du début.
  const reload = async () => {
    storeFilters()
    items.value = []
    total.value = 0
    await load()
  }
  const setType = async (value: IFeedType) => {
    if (value === type.value) return
    type.value = value
    await reload()
  }
  const toggleFollowingOnly = async () => {
    followingOnly.value = !followingOnly.value
    await reload()
  }

  return { isLoading, items, total, type, followingOnly, hasMore, load, loadMore, setType, toggleFollowingOnly }
}
