import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

// Barres fixes en bas d'écran propres à une page (ex : onglets Photos / Notes d'un album, mobile),
// en plus du bottom nav et de la barre d'onglets du profil, déjà connus du layout. Leur hauteur
// totale entre dans le calcul de `--fab-bottom` (AppLayoutDefault.vue) : la position de tous les
// boutons ronds flottants (ScrollToTopButton & co), juste au-dessus des barres.
export const useFabLayoutStore = defineStore('fabLayout', () => {
  const bottomBars = ref<Record<string, number>>({})

  // Déclare (hauteur > 0) ou retire (0) une barre fixe du bas, identifiée par `key`.
  const setBottomBar = (key: string, height: number) => {
    const next = { ...bottomBars.value }
    if (height > 0) next[key] = height
    else delete next[key]
    bottomBars.value = next
  }

  const extraBottomBarsHeight = computed(() => Object.values(bottomBars.value).reduce((sum, h) => sum + h, 0))

  return { setBottomBar, extraBottomBarsHeight }
})
