import type { LikeTargetType } from '@/services/likesService'
import { useAuthStore } from '@/stores/authStore'
import axios from 'axios'
import { ref, watch, type Ref } from 'vue'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001/api'

export interface InteractionSettings {
  likesDisabled: boolean
  commentsDisabled: boolean
}

const ENABLED: InteractionSettings = { likesDisabled: false, commentsDisabled: false }

// Cache partagé : LikeButton.vue et CommentThread.vue d'un même contenu ne font qu'une requête.
// Vidé quand le propriétaire change les réglages de son album (ModalEditVoyage.vue).
const cache = new Map<string, Promise<InteractionSettings>>()

export const invalidateInteractionSettings = () => {
  cache.clear()
  version.value++
}
const version = ref(0)

const fetchSettings = (targetType: LikeTargetType, targetId: number): Promise<InteractionSettings> => {
  // Seuls les albums et leurs photos ont ce réglage (adresses, listes : toujours actifs). Visiteur
  // sans compte : pas de likes ni de commentaires à afficher, rien à demander (route réservée aux
  // connectés).
  if ((targetType !== 'voyage' && targetType !== 'photo') || !targetId) return Promise.resolve(ENABLED)
  if (!useAuthStore().isAuthenticated) return Promise.resolve(ENABLED)
  const key = `${targetType}:${targetId}`
  let pending = cache.get(key)
  if (!pending) {
    pending = axios
      .get<InteractionSettings>(`${API_URL}/interactions/settings`, { params: { target_type: targetType, target_id: targetId } })
      .then(({ data }) => data)
      .catch(() => {
        cache.delete(key)
        return ENABLED
      })
    cache.set(key, pending)
  }
  return pending
}

// Likes / commentaires désactivés par le propriétaire de l'album (album et toutes ses photos).
// `settings` reste à "activé" tant que la réponse n'est pas arrivée.
export const useInteractionSettings = (targetType: Ref<LikeTargetType>, targetId: Ref<number>) => {
  const settings = ref<InteractionSettings>(ENABLED)
  const load = async () => {
    settings.value = await fetchSettings(targetType.value, targetId.value)
  }
  watch([targetType, targetId, version], load, { immediate: true })
  return { settings }
}
