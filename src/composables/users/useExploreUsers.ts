import { usersService, type UserSummary } from '@/services/usersService'
import { ref } from 'vue'
import useToast from '../utils/useToast'

const PAGE_SIZE = 30

export const useExploreUsers = () => {
  const toast = useToast()
  const isLoading = ref(false)
  const users = ref<UserSummary[]>([])
  const total = ref(0)
  const query = ref('')

  const hasMore = () => users.value.length < total.value

  const search = async (q: string) => {
    query.value = q
    isLoading.value = true
    try {
      const result = await usersService.search({ q: q || undefined, limit: PAGE_SIZE, offset: 0 })
      users.value = result.users
      total.value = result.total
    } catch (err) {
      toast.displayError({ message: `Erreur lors de la recherche d'utilisateurs: ${err instanceof Error ? err.message : String(err)}` })
    } finally {
      isLoading.value = false
    }
  }

  const loadMore = async () => {
    if (isLoading.value || !hasMore()) return
    isLoading.value = true
    try {
      const result = await usersService.search({ q: query.value || undefined, limit: PAGE_SIZE, offset: users.value.length })
      users.value = [...users.value, ...result.users]
      total.value = result.total
    } catch (err) {
      toast.displayError({ message: `Erreur lors du chargement d'utilisateurs: ${err instanceof Error ? err.message : String(err)}` })
    } finally {
      isLoading.value = false
    }
  }

  return { isLoading, users, total, hasMore, search, loadMore }
}
