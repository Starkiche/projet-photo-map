import { usersService } from '@/services/usersService'
import { ref } from 'vue'
import useToast from '../utils/useToast'

function extractErrorMessage(err: unknown): string {
  if (typeof err === 'object' && err !== null && 'response' in err) {
    const message = (err as { response?: { data?: { error?: string } } }).response?.data?.error
    if (message) return message
  }
  return err instanceof Error ? err.message : String(err)
}

export const useUpdateProfile = () => {
  const toast = useToast()
  const isLoading = ref(false)

  const updateProfile = async (data: { displayName?: string; bio?: string; interests?: string[]; isPrivate?: boolean; hideTutorials?: boolean; challengeOptOut?: boolean }) => {
    isLoading.value = true
    try {
      return await usersService.updateMe(data)
    } catch (err) {
      toast.displayError({ message: `Erreur lors de la mise à jour du profil: ${extractErrorMessage(err)}` })
      return null
    } finally {
      isLoading.value = false
    }
  }

  return { isLoading, updateProfile }
}
