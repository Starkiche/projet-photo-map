import { usersService } from '@/services/usersService'
import { ref } from 'vue'
import useToast from '../utils/useToast'

export const useFollow = () => {
  const toast = useToast()
  const isLoading = ref(false)

  const toggleFollow = async (username: string, isCurrentlyFollowing: boolean) => {
    isLoading.value = true
    try {
      return isCurrentlyFollowing ? await usersService.unfollow(username) : await usersService.follow(username)
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err)
      toast.displayError({ message: `Erreur lors du suivi de ${username}: ${errorMessage}` })
      return null
    } finally {
      isLoading.value = false
    }
  }

  return { isLoading, toggleFollow }
}
