import { usersService, type MeAccount } from '@/services/usersService'
import { ref } from 'vue'
import useToast from '../utils/useToast'

export const useMeAccount = () => {
  const toast = useToast()
  const isLoading = ref(false)

  const fetchAccount = async (): Promise<MeAccount | null> => {
    isLoading.value = true
    try {
      return await usersService.getMeAccount()
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err)
      toast.displayError({ message: `Erreur lors du chargement des informations du compte: ${errorMessage}` })
      return null
    } finally {
      isLoading.value = false
    }
  }

  return { isLoading, fetchAccount }
}
