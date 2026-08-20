import { ref } from 'vue'
import useToast from '../utils/useToast'
import { modifyVoyageEndpoint } from '@/services/voyageService'
import type { IVoyage } from '@/views/voyagesPage/interfaces/IVoyage'

export const useModifyVoyage = () => {
  const toast = useToast()
  const isLoading = ref(false)
  const error = ref<string | null>(null)

  const modifyVoyage = async (data: IVoyage): Promise<IVoyage> => {
    isLoading.value = true
    error.value = null

    try {
      // BaseInputDate produit des dates au format DD/MM/YYYY (slashes) ; la base stocke du
      // DD-MM-YYYY (tirets, comme à la création) — sans cette conversion, un album édité aurait
      // un format différent d'un album jamais édité, ce qui casse le filtre par année (parsing
      // sur `-`) et toute autre logique qui suppose des tirets.
      const normalized: IVoyage = {
        ...data,
        startDate: data.startDate.replace(/\//g, '-'),
        endDate: data.endDate.replace(/\//g, '-')
      }
      const updated = await modifyVoyageEndpoint(normalized)
      toast.displaySuccess({ message: 'Album modifié avec succès !', hideCloseButton: true })
      return updated
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err)
      error.value = errorMessage
      console.error('❌ Erreur lors de la modification de l\'album:', errorMessage)
      toast.displayError({
        message: `Erreur lors de la modification de l'album: ${errorMessage}`
      })
      throw err
    } finally {
      isLoading.value = false
    }
  }

  return { modifyVoyage, isLoading, error }
}
