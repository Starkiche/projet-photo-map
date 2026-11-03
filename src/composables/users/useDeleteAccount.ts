import { usersService } from '@/services/usersService'
import { ref } from 'vue'
import useToast from '../utils/useToast'

const DELETE_ACCOUNT_ERROR_MESSAGES: Record<string, string> = {
  invalid_credentials: 'Mot de passe incorrect',
  missing_password: 'Merci de saisir votre mot de passe',
  invalid_confirmation: "Le nom d'utilisateur saisi ne correspond pas",
  last_admin: 'Impossible de supprimer le dernier compte administrateur restant'
}

function extractReason(err: unknown): string | undefined {
  if (typeof err !== 'object' || err === null || !('response' in err)) return undefined
  const response = (err as { response?: { data?: { reason?: string } } }).response
  return response?.data?.reason
}

export const useDeleteAccount = () => {
  const toast = useToast()
  const isLoading = ref(false)

  const deleteAccount = async (confirmation: { password?: string; confirmUsername?: string }): Promise<boolean> => {
    isLoading.value = true
    try {
      await usersService.deleteMe(confirmation)
      return true
    } catch (err) {
      const reason = extractReason(err)
      const message = (reason && DELETE_ACCOUNT_ERROR_MESSAGES[reason]) || 'Erreur lors de la suppression du compte'
      toast.displayError({ message })
      return false
    } finally {
      isLoading.value = false
    }
  }

  return { isLoading, deleteAccount }
}
