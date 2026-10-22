import { defineStore } from 'pinia'
import { ref } from 'vue'

// Indicateur de chargement : fine barre de progression en haut de l'écran (AppTopProgress.vue).
// - N'apparaît qu'au-delà de SHOW_DELAY_MS : un chargement rapide (page, onglet, photo ouverte depuis
//   le fil) se fait sans rien afficher. Un hide() avant ce délai annule l'affichage.
// - Filet de sécurité : jamais affiché plus de LOADER_MAX_DURATION_MS d'affilée (délai relancé à
//   chaque show() pendant qu'il est visible), au cas où une page oublierait de le masquer.
const SHOW_DELAY_MS = 200
const LOADER_MAX_DURATION_MS = 5000

export const useLoaderStore = defineStore('loader', () => {
  const isLoading = ref(false)
  let showTimeout: ReturnType<typeof setTimeout> | null = null
  let safetyTimeout: ReturnType<typeof setTimeout> | null = null

  const armSafety = () => {
    if (safetyTimeout) clearTimeout(safetyTimeout)
    safetyTimeout = setTimeout(() => {
      isLoading.value = false
      safetyTimeout = null
    }, LOADER_MAX_DURATION_MS)
  }

  const show = () => {
    // Déjà visible : on prolonge simplement le filet de sécurité.
    if (isLoading.value) {
      armSafety()
      return
    }
    // Affichage déjà programmé : on garde le délai en cours.
    if (showTimeout) return
    showTimeout = setTimeout(() => {
      showTimeout = null
      isLoading.value = true
      armSafety()
    }, SHOW_DELAY_MS)
  }

  const hide = () => {
    if (showTimeout) {
      clearTimeout(showTimeout)
      showTimeout = null
    }
    if (safetyTimeout) {
      clearTimeout(safetyTimeout)
      safetyTimeout = null
    }
    isLoading.value = false
  }

  return { isLoading, show, hide }
})
