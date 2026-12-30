import { usersService } from '@/services/usersService'
import type { IPhoto } from '@/interfaces/IPhoto'
import type { IPhotoPoint } from '@/interfaces/IPhotoPoint'
import { loadPhotoDetails, loadPhotoPoints } from '@/services/photosService'
import { useAuthStore } from '@/stores/authStore'
import useModalStore from '@/stores/modalStore'
import ModalOpenPhoto from '@/views/mainPicturesPage/components/ModalOpenPhoto.vue'
import { computed, onBeforeUnmount, ref } from 'vue'
import useToast from '../utils/useToast'

// Attente avant d'afficher l'indicateur : rien ne clignote quand le serveur répond vite.
const LOADING_DELAY_MS = 250

// Photos du globe d'un profil, commun au planisphère 2D et au globe 3D : positions et miniatures au
// chargement, détail des photos au clic (photo seule ou pile), puis visualiseur « découverte ».
export const useProfilePhotoPoints = (username: () => string | undefined) => {
  const authStore = useAuthStore()
  const modalStore = useModalStore()
  const toast = useToast()

  const isOwnProfile = computed(() => !!username() && authStore.currentUsername === username())

  // Nom affiché du profil consulté (propriétaire dans le visualiseur) ; le pseudo en attendant.
  const displayName = ref<string>()
  const loadDisplayName = () => {
    const name = username()
    if (!name || isOwnProfile.value) return
    usersService
      .getByUsername(name)
      .then((profile) => (displayName.value = profile.displayName))
      .catch(() => {})
  }

  const details = new Map<number, IPhoto>()
  const isOpening = ref(false)
  let openRequest = 0
  let loadingTimer: ReturnType<typeof setTimeout> | undefined

  // `pile` : photos du même endroit, parcourues dans le visualiseur.
  const openPhoto = async (point: IPhotoPoint, pile: IPhotoPoint[] = [point]) => {
    const request = ++openRequest
    clearTimeout(loadingTimer)
    loadingTimer = setTimeout(() => (isOpening.value = true), LOADING_DELAY_MS)
    try {
      const missing = pile.filter((p) => !details.has(p.dbId)).map((p) => p.dbId)
      if (missing.length) {
        for (const photo of await loadPhotoDetails(missing, username())) if (photo.dbId) details.set(photo.dbId, photo)
      }
      // Autre photo choisie entre-temps, ou page quittée.
      if (request !== openRequest) return
      const photos = pile.map((p) => details.get(p.dbId)).filter((p): p is IPhoto => !!p)
      const startIndex = photos.findIndex((p) => p.dbId === point.dbId)
      if (startIndex === -1) throw new Error('Photo introuvable')
      const owner = username() ?? authStore.currentUsername
      modalStore.open({
        component: ModalOpenPhoto,
        componentProps: {
          photos,
          startIndex,
          // Le globe n'est que de la consultation, y compris pour ses propres photos.
          readOnly: true,
          // Ses propres photos : pas de « Suivre » ni de « Signaler ».
          isOwnContent: !username() || isOwnProfile.value,
          owner: owner ? { username: owner, displayName: displayName.value } : undefined,
          discover: true,
          placeStrip: photos.length > 1
        }
      })
    } catch {
      if (request === openRequest) toast.displayError({ message: "Cette photo n'a pas pu être chargée." })
    } finally {
      if (request === openRequest) {
        clearTimeout(loadingTimer)
        isOpening.value = false
      }
    }
  }

  onBeforeUnmount(() => {
    openRequest++
    clearTimeout(loadingTimer)
  })

  return { isOwnProfile, isOpening, loadDisplayName, loadPoints: () => loadPhotoPoints(username()), openPhoto }
}
