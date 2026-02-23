import type { IPhoto } from '@/interfaces/IPhoto'
import { getVoyageByFolderFromDataVoyages } from '@/services/voyageService'
import type { IVoyage } from '@/views/voyagesPage/interfaces/IVoyage'
import { ref } from 'vue'
import useToast from './utils/useToast'
import { loadPhotosFromFolder } from '@/services/photosService'

export const useConsultVoyage = () => {
  const toast = useToast()
  const isLoading = ref(false)
  const error = ref<string | null>(null)

  const getVoyageBannerInfos = async (folder: string): Promise<IVoyage> => {
    try {
      isLoading.value = true
      error.value = null

      const voyage = await getVoyageByFolderFromDataVoyages(folder)

      return voyage
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err)
      error.value = errorMessage
      console.error('❌ Erreur:', errorMessage)
      toast.displayError({ message: `Erreur récupération du voyage: ${errorMessage}` })
      throw new Error(`Erreur récupération du voyage: ${errorMessage}`)
    } finally {
      isLoading.value = false
    }
  }

  const getVoyagePhotos = async (folder: string): Promise<IPhoto[]> => {
    try {
      isLoading.value = true
      error.value = null

      // Charger les photos du dossier
      const photos = await loadPhotosFromFolder(folder)
      console.log(`✅ Loaded ${photos.length} photos for folder: ${folder}`)

      return photos
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err)
      error.value = errorMessage
      console.error('❌ Erreur:', errorMessage)
      toast.displayError({ message: `Erreur récupération des photos: ${errorMessage}` })
      throw new Error(`Erreur récupération des photos: ${errorMessage}`)
    } finally {
      isLoading.value = false
    }
  }

  return { getVoyageBannerInfos, getVoyagePhotos, isLoading, error }
}
