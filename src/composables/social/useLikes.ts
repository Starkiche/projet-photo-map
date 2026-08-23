import { likesService, type LikeTargetType } from '@/services/likesService'
import { ref } from 'vue'
import useToast from '../utils/useToast'

export const useLikes = () => {
  const toast = useToast()
  const isLoading = ref(false)

  const fetchSummary = async (targetType: LikeTargetType, targetId: number) => {
    try {
      return await likesService.summary(targetType, targetId)
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err)
      toast.displayError({ message: `Erreur lors du chargement des likes: ${errorMessage}` })
      return null
    }
  }

  const toggleLike = async (targetType: LikeTargetType, targetId: number, currentlyLiked: boolean) => {
    isLoading.value = true
    try {
      return currentlyLiked
        ? await likesService.unlike(targetType, targetId)
        : await likesService.like(targetType, targetId)
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err)
      toast.displayError({ message: `Erreur lors du like: ${errorMessage}` })
      return null
    } finally {
      isLoading.value = false
    }
  }

  return { isLoading, fetchSummary, toggleLike }
}
