import type { IAdresse } from '@/views/adressesPage/interfaces/IAdresse'
import { ref } from 'vue'
import useToast from '../utils/useToast'
import { updateAddressEndpoint } from '@/services/adressesService'
import bus from '@/bus/EventBus'
import EventBusName from '@/bus/EventBusName'

export const useModifyAdresse = () => {
  const toast = useToast()
  const isLoading = ref(false)
  const error = ref<string | null>(null)

  const modifyAdresse = async (id: number, formData: FormData): Promise<IAdresse> => {
    try {
      isLoading.value = true
      error.value = null

      const response = await updateAddressEndpoint(id, formData)
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        const errorMsg = errorData.error || response.statusText
        toast.displayError({ message: `Erreur modification de l'adresse: ${errorMsg}` })
        throw new Error(errorMsg)
      }

      const result: IAdresse = await response.json()
      toast.displaySuccess({ message: 'Adresse modifiée avec succès !', hideCloseButton: true })
      bus.emit(EventBusName.TRIGGER_RELOAD_ADRESSES)
      return result
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err)
      error.value = errorMessage
      throw err
    } finally {
      isLoading.value = false
    }
  }

  return { modifyAdresse, isLoading, error }
}
