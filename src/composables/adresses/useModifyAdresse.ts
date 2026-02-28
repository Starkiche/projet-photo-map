import type { IAdresse } from '@/views/adressesPage/interfaces/IAdresse'
import type { CreateAddressInput } from '@/services/adressesService'
import { ref } from 'vue'
import useToast from '../utils/useToast'
import { updateAddress } from '@/services/adressesService'

export const useModifyAdresse = () => {
  const toast = useToast()
  const isLoading = ref(false)
  const error = ref<string | null>(null)

  const modifyAdresse = async (id: number, input: Partial<CreateAddressInput>): Promise<IAdresse> => {
    try {
      isLoading.value = true
      error.value = null
      return await updateAddress(id, input)
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err)
      error.value = errorMessage
      toast.displayError({ message: `Erreur modification de l'adresse: ${errorMessage}` })
      throw new Error(`Erreur modification de l'adresse: ${errorMessage}`)
    } finally {
      isLoading.value = false
    }
  }

  return { modifyAdresse, isLoading, error }
}
