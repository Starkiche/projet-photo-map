import { getAllVoyagesFromDataVoyages } from '@/services/voyageService'
import type { IVoyage } from '@/views/voyagesPage/interfaces/IVoyage'
import { ref } from 'vue'
import useToast from '../utils/useToast'

export const useGetVoyagesList = () => {
  const toast = useToast()
  const isLoading = ref(false)
  const error = ref<string | null>(null)

  const getVoyagesList = async (username?: string): Promise<IVoyage[]> => {
    try {
      isLoading.value = true
      error.value = null

      const voyagesList = await getAllVoyagesFromDataVoyages(username)

      return voyagesList
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err)
      error.value = errorMessage
      toast.displayError({ message: `Erreur récupération liste des albums: ${errorMessage}` })
      throw new Error(`Erreur récupération liste des albums: ${errorMessage}`)
    } finally {
      isLoading.value = false
    }
  }

  return { getVoyagesList, isLoading, error }
}
