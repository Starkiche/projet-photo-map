import { getStats, type IStats } from '@/services/statsService'
import { ref } from 'vue'
import useToast from '../utils/useToast'

export const useGetStats = () => {
  const toast = useToast()
  const isLoading = ref(false)
  const stats = ref<IStats | null>(null)

  const fetchStats = async () => {
    try {
      isLoading.value = true
      stats.value = await getStats()
    } catch (err) {
      toast.displayError({ message: 'Erreur lors du chargement des statistiques' })
      throw err
    } finally {
      isLoading.value = false
    }
  }

  return { fetchStats, stats, isLoading }
}
