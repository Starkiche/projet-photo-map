import type { IAdresse } from '@/views/adressesPage/interfaces/IAdresse'
import type { CreateAddressInput } from '@/services/adressesService'
import { ref } from 'vue'
import useToast from '../utils/useToast'
import { createAddress } from '@/services/adressesService'

export const useCreateAdresse = () => {
  const toast = useToast()
  const isLoading = ref(false)
  const error = ref<string | null>(null)

  const createAdresse = async (input: CreateAddressInput): Promise<IAdresse> => {
    try {
      isLoading.value = true
      error.value = null
      return await createAddress(input)
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err)
      error.value = errorMessage
      toast.displayError({ message: `Erreur création de l'adresse: ${errorMessage}` })
      throw new Error(`Erreur création de l'adresse: ${errorMessage}`)
    } finally {
      isLoading.value = false
    }
  }

  return { createAdresse, isLoading, error }
}
