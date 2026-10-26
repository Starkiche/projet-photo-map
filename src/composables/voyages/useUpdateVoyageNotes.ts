import { ref } from 'vue'
import useToast from '../utils/useToast'
import { updateVoyageNotesEndpoint } from '@/services/voyageService'

export const useUpdateVoyageNotes = () => {
  const toast = useToast()
  const isLoading = ref(false)
  const error = ref<string | null>(null)

  // `silent` : pas de message de succès (ex. création de l'onglet Notes, vide)
  const updateVoyageNotes = async (
    id: number,
    notes: string[],
    dayAdresses?: Record<number, number[]>,
    options: { silent?: boolean } = {}
  ): Promise<void> => {
    isLoading.value = true
    error.value = null

    try {
      await updateVoyageNotesEndpoint(id, notes, dayAdresses)
      if (!options.silent) toast.displaySuccess({ message: 'Notes sauvegardées avec succès !', hideCloseButton: true })
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err)
      error.value = errorMessage
      console.error('❌ Erreur lors de la sauvegarde des notes:', errorMessage)
      toast.displayError({ message: `Erreur lors de la sauvegarde des notes: ${errorMessage}` })
      throw err
    } finally {
      isLoading.value = false
    }
  }

  return { updateVoyageNotes, isLoading, error }
}
