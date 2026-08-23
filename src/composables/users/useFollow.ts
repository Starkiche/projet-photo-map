import type { FollowStatus } from '@/services/usersService'
import { usersService } from '@/services/usersService'
import { ref } from 'vue'
import useToast from '../utils/useToast'

export const useFollow = () => {
  const toast = useToast()
  const isLoading = ref(false)

  // 'following' -> se désabonner ; 'pending' -> annuler la demande envoyée (même endpoint côté
  // API, qui gère les deux cas) ; 'none' -> envoyer une demande de suivi (immédiate si le compte
  // est public, en attente sinon).
  const toggleFollow = async (username: string, currentStatus: FollowStatus) => {
    isLoading.value = true
    try {
      return currentStatus === 'none' ? await usersService.follow(username) : await usersService.unfollow(username)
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
