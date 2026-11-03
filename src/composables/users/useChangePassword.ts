import { authService, extractAuthErrorReason } from '@/services/authService'
import { useAuthStore } from '@/stores/authStore'
import { ref } from 'vue'
import useToast from '../utils/useToast'

const CHANGE_PASSWORD_ERROR_MESSAGES: Record<string, string> = {
  invalid_credentials: 'Le mot de passe actuel est incorrect',
  invalid_password: 'Le nouveau mot de passe doit contenir au moins 8 caractères',
  missing_fields: 'Merci de remplir les deux champs'
}

export const useChangePassword = () => {
  const toast = useToast()
  const isLoading = ref(false)

  const changePassword = async (currentPassword: string, newPassword: string): Promise<boolean> => {
    isLoading.value = true
    try {
      const authStore = useAuthStore()
      const created = authStore.user?.hasPassword === false
      const { token } = await authService.changePassword(currentPassword, newPassword)
      // Les autres appareils sont déconnectés ; celui-ci garde la main avec son nouveau jeton.
      if (token) authStore.setToken(token)
      if (authStore.user) authStore.user.hasPassword = true
      toast.displaySuccess({
        message: created ? 'Mot de passe créé.' : 'Mot de passe modifié. Vos autres appareils ont été déconnectés.'
      })
      return true
    } catch (err) {
      const reason = extractAuthErrorReason(err)
      const message = (reason && CHANGE_PASSWORD_ERROR_MESSAGES[reason]) || 'Erreur lors du changement de mot de passe'
      toast.displayError({ message })
      return false
    } finally {
      isLoading.value = false
    }
  }

  return { isLoading, changePassword }
}
