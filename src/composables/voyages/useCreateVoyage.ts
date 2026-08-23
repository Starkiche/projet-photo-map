import bus from '@/bus/EventBus'
import EventBusName from '@/bus/EventBusName'
import useToast from '../utils/useToast'
import { createVoyageEndpoint } from '@/services/voyageService'
import type { IVoyageCreateForm } from '@/views/voyagesPage/interfaces/IVoyageCreateForm'
import { ref } from 'vue'

export const useCreateVoyage = () => {
  const toast = useToast()
  const isLoading = ref(false)

  const createVoyage = async (formData: IVoyageCreateForm) => {
    isLoading.value = true

    try {
      console.log('💾 Création de l\'album avec photos...')

      // Construire FormData pour l'envoi
      const formDataToSend = new FormData()
      formDataToSend.append(
        'voyageData',
        JSON.stringify({
          title: formData.title || '',
          resume: formData.resume || '',
          countries: JSON.stringify(formData.countries || []),
          locations: JSON.stringify(formData.locations || []),
          startDate: (formData.startDate || '').replace(/\//g, '-'),
          endDate: (formData.endDate || '').replace(/\//g, '-'),
          tags: JSON.stringify(formData.tags || []),
          visibility: formData.visibility || 'public'
        })
      )

      // Ajouter les fichiers photos
      for (const photo of formData.photos) {
        formDataToSend.append('photos', photo)
      }

      // Un seul appel API qui gère tout
      const response = await createVoyageEndpoint(formDataToSend)
      if (!response.ok) {
        const body = await response.json().catch(() => null)
        throw new Error(body?.error || `Erreur création album: ${response.statusText}`)
      }

      const result = await response.json()
      console.log('✅ Album créé avec succès!', result)
      toast.displaySuccess({ message: `Album "${formData.title}" créé avec succès !`, hideCloseButton: true })
      bus.emit(EventBusName.TRIGGER_SEARCH_VOYAGES)

      return result
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error)
      console.error('❌ Erreur:', errorMessage)
      toast.displayError({ message: `Création album échouée: ${errorMessage}` })
      throw new Error(`Création album échouée: ${errorMessage}`)
    } finally {
      isLoading.value = false
    }
  }

  return { createVoyage, isLoading }
}
