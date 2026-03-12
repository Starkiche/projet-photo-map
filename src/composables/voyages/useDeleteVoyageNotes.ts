import { ref } from 'vue'
import useToast from '../utils/useToast'
import { deleteVoyageNotesEndpoint } from '@/services/voyageService'

export const useDeleteVoyageNotes = () => {
  const toast = useToast()
  const isLoading = ref(false)
  const error = ref<string | null>(null)

  const deleteVoyageNotes = async (id: number): Promise<void> => {
    const confirmed = confirm('Êtes-vous sûr de vouloir supprimer toutes les notes de ce voyage ?')
    if (!confirmed) {
      return
    }

    isLoading.value = true
    error.value = null

    try {
      await deleteVoyageNotesEndpoint(id)
      toast.displaySuccess({ message: 'Notes supprimées avec succès !', hideCloseButton: true })
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err)
      error.value = errorMessage
      console.error('❌ Erreur lors de la suppression des notes:', errorMessage)
      toast.displayError({ message: `Erreur lors de la suppression des notes: ${errorMessage}` })
      throw err
    } finally {
      isLoading.value = false
    }
  }

  return { deleteVoyageNotes, isLoading, error }
}
