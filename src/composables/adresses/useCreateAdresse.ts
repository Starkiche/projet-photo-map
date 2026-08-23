import type { IAdresse } from '@/views/adressesPage/interfaces/IAdresse'
import type { CreateAddressInput } from '@/services/adressesService'
import { ref } from 'vue'
import useToast from '../utils/useToast'
import { createAddressEndpoint } from '@/services/adressesService'
import bus from '@/bus/EventBus'
import EventBusName from '@/bus/EventBusName'

export const useCreateAdresse = () => {
  const toast = useToast()
  const isLoading = ref(false)
  const error = ref<string | null>(null)

  const createAdresse = async (input: CreateAddressInput): Promise<IAdresse> => {
    try {
      isLoading.value = true
      error.value = null

      const formData = new FormData()
      formData.append('adresseData', JSON.stringify({
        title: input.title,
        locationName: input.locationName,
        country: input.country,
        city: input.city,
        latitude: input.latitude,
        longitude: input.longitude,
        description: input.description,
        typeOfAdress: JSON.stringify(input.typeOfAdress),
        pointsForts: JSON.stringify(input.pointsForts ?? []),
        noteConsomables: input.noteConsomables,
        noteLieu: input.noteLieu,
        webSiteLink: input.webSiteLink,
        googleMapsLink: input.googleMapsLink,
        visibility: input.visibility ?? 'public'
      }))

      if (input.mainPic) {
        formData.append('mainPic', input.mainPic)
      }
      for (const pic of input.additionalPics ?? []) {
        formData.append('additionalPics', pic)
      }

      const response = await createAddressEndpoint(formData)
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        const errorMsg = errorData.error || response.statusText
        toast.displayError({ message: `Erreur création de l'adresse: ${errorMsg}` })
        throw new Error(errorMsg)
      }

      const result: IAdresse = await response.json()
      toast.displaySuccess({ message: `Adresse "${input.title}" créée avec succès !`, hideCloseButton: true })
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

  return { createAdresse, isLoading, error }
}
