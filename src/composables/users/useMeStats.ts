import { usersService, type MeStats } from '@/services/usersService'
import { ref } from 'vue'
import useToast from '../utils/useToast'

export const useMeStats = () => {
  const toast = useToast()
  const isLoading = ref(false)
  const stats = ref<MeStats | null>(null)

  const fetchMeStats = async () => {
    try {
      isLoading.value = true
      stats.value = await usersService.getMeStats()
    } catch (err) {
      toast.displayError({ message: 'Erreur lors du chargement de vos statistiques' })
      throw err
    } finally {
      isLoading.value = false
    }
  }

  return { fetchMeStats, stats, isLoading }
}
