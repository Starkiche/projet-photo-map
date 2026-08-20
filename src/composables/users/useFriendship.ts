import { friendshipsService } from '@/services/friendshipsService'
import type { FriendshipStatus } from '@/services/usersService'
import { ref } from 'vue'
import useToast from '../utils/useToast'

export const useFriendship = () => {
  const toast = useToast()
  const isLoading = ref(false)

  const sendRequest = async (username: string): Promise<FriendshipStatus | null> => {
    isLoading.value = true
    try {
      const result = await friendshipsService.sendRequest(username)
      return result.status
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err)
      toast.displayError({ message: `Erreur lors de l'envoi de la demande d'ami: ${errorMessage}` })
      return null
    } finally {
      isLoading.value = false
    }
  }

  const respond = async (friendshipId: number, status: 'accepted' | 'declined'): Promise<boolean> => {
    isLoading.value = true
    try {
      await friendshipsService.respond(friendshipId, status)
      return true
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err)
      toast.displayError({ message: `Erreur lors de la réponse à la demande d'ami: ${errorMessage}` })
      return false
    } finally {
      isLoading.value = false
    }
  }

  const remove = async (friendshipId: number): Promise<boolean> => {
    isLoading.value = true
    try {
      await friendshipsService.remove(friendshipId)
      return true
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err)
      toast.displayError({ message: `Erreur: ${errorMessage}` })
      return false
    } finally {
      isLoading.value = false
    }
  }

  return { isLoading, sendRequest, respond, remove }
}
