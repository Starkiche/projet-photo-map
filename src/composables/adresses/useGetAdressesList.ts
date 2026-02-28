import type { IAdresse } from '@/views/adressesPage/interfaces/IAdresse'
import { ref } from 'vue'
import useToast from '../utils/useToast'
import { loadAddresses, loadAddressesPaginated, type PaginatedAddressesResponse } from '@/services/adressesService'

export const useGetAdressesList = () => {
  const toast = useToast()
  const isLoading = ref(false)
  const error = ref<string | null>(null)

  const getAdressesList = async (): Promise<IAdresse[]> => {
    try {
      isLoading.value = true
      error.value = null
      return await loadAddresses()
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err)
      error.value = errorMessage
      toast.displayError({ message: `Erreur récupération des adresses: ${errorMessage}` })
      throw new Error(`Erreur récupération des adresses: ${errorMessage}`)
    } finally {
      isLoading.value = false
    }
  }

  const getAdressesListPaginated = async (page = 1, limit = 20): Promise<PaginatedAddressesResponse> => {
    try {
      isLoading.value = true
      error.value = null
      return await loadAddressesPaginated(page, limit)
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err)
      error.value = errorMessage
      toast.displayError({ message: `Erreur récupération des adresses: ${errorMessage}` })
      throw new Error(`Erreur récupération des adresses: ${errorMessage}`)
    } finally {
      isLoading.value = false
    }
  }

  return { getAdressesList, getAdressesListPaginated, isLoading, error }
}
