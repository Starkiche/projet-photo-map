import { usersService, type UserSummary } from '@/services/usersService'
import { ref } from 'vue'
import useToast from '../utils/useToast'

// Explorer › Utilisateurs : une page à la fois (pages numérotées), filtrée par la recherche.
export const EXPLORE_USERS_PAGE_SIZE = 24

export const useExploreUsers = () => {
  const toast = useToast()
  const isLoading = ref(false)
  const users = ref<UserSummary[]>([])
  const total = ref(0)
  const query = ref('')
  const page = ref(1)

  const load = async () => {
    isLoading.value = true
    try {
      const result = await usersService.search({
        q: query.value || undefined,
        limit: EXPLORE_USERS_PAGE_SIZE,
        offset: (page.value - 1) * EXPLORE_USERS_PAGE_SIZE
      })
      users.value = result.users
      total.value = result.total
    } catch (err) {
      toast.displayError({ message: `Erreur lors de la recherche d'utilisateurs: ${err instanceof Error ? err.message : String(err)}` })
    } finally {
      isLoading.value = false
    }
  }

  // Nouvelle recherche : retour à la 1re page.
  const search = async (q: string) => {
    query.value = q
    page.value = 1
    await load()
  }

  const goToPage = async (value: number) => {
    page.value = value
    await load()
  }

  return { isLoading, users, total, page, search, goToPage }
}
