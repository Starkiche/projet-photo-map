import { usersService } from '@/services/usersService'
import { useAuthStore } from '@/stores/authStore'
import { ref } from 'vue'

export interface OwnProfilePreview {
  displayName: string
  avatarUrl?: string
}

// État partagé au niveau du module (pas par appel du composable) : AppLoaderMapBackground.vue,
// qui consomme ceci, est remonté à chaque affichage de l'écran de chargement (donc à chaque
// changement d'URL) — sans ce cache, on relancerait un appel réseau à chaque navigation pour
// une donnée qui ne change quasiment jamais en cours de session.
const preview = ref<OwnProfilePreview | null>(null)
let loadedForUsername: string | null = null
let loadingPromise: Promise<void> | null = null

export function useOwnProfilePreview() {
  const authStore = useAuthStore()

  const username = authStore.currentUsername
  if (!username) {
    preview.value = null
    loadedForUsername = null
  } else if (loadedForUsername !== username && !loadingPromise) {
    loadingPromise = usersService
      .getByUsername(username)
      .then((profile) => {
        preview.value = { displayName: profile.displayName || profile.username, avatarUrl: profile.avatarUrl }
        loadedForUsername = username
      })
      .catch(() => {
        // Repli silencieux : cet aperçu n'est qu'un décor de l'écran de chargement, pas une
        // donnée critique — pas de toast d'erreur pour un échec ici.
        preview.value = { displayName: username }
        loadedForUsername = username
      })
      .finally(() => {
        loadingPromise = null
      })
  }

  return { preview }
}
