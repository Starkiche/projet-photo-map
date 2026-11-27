import type { IPhoto } from '@/interfaces/IPhoto'
import { getVoyageByFolderFromDataVoyages } from '@/services/voyageService'
import type { IVoyage } from '@/views/voyagesPage/interfaces/IVoyage'
import { ref } from 'vue'
import { loadPhotosFromFolder } from '@/services/photosService'

// Pas de toast d'erreur ici : la page détail d'un album (VoyageConsultPage.vue) affiche déjà son
// propre écran d'erreur — et pour un visiteur sans compte arrivé sur un album réservé aux abonnés
// ou privé, l'invitation à se connecter, sans message technique ("Voyage not found…") en plus.
export const useConsultVoyage = () => {
  const isLoading = ref(false)
  const error = ref<string | null>(null)

  const getVoyageBannerInfos = async (folder: string): Promise<IVoyage> => {
    try {
      isLoading.value = true
      error.value = null
      return await getVoyageByFolderFromDataVoyages(folder)
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err)
      error.value = errorMessage
      // `status` : statut HTTP de la réponse (absent si le serveur n'a pas répondu), pour choisir le
      // bon écran d'erreur (AlbumNotFound.vue).
      throw Object.assign(new Error(`Erreur récupération de l'album: ${errorMessage}`), {
        status: (err as { status?: number } | undefined)?.status
      })
    } finally {
      isLoading.value = false
    }
  }

  const getVoyagePhotos = async (folder: string): Promise<IPhoto[]> => {
    try {
      isLoading.value = true
      error.value = null
      return await loadPhotosFromFolder(folder)
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err)
      error.value = errorMessage
      throw new Error(`Erreur récupération des photos: ${errorMessage}`)
    } finally {
      isLoading.value = false
    }
  }

  return { getVoyageBannerInfos, getVoyagePhotos, isLoading, error }
}
