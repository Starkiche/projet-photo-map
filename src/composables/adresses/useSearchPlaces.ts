import { ref } from 'vue'
import { searchPlaces, type GeocodeResult } from '@/services/geocodeService'

export const useSearchPlaces = () => {
  const isLoading = ref(false)

  const search = async (query: string): Promise<GeocodeResult[]> => {
    isLoading.value = true
    try {
      return await searchPlaces(query)
    } catch {
      // Échec silencieux : une recherche ratée retombe simplement sur "aucun résultat", l'utilisateur
      // a de toute façon le bouton "Remplir manuellement" comme repli, pas besoin d'un toast bloquant.
      return []
    } finally {
      isLoading.value = false
    }
  }

  return { search, isLoading }
}
