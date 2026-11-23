import { ref } from 'vue'

// Affichage du globe d'un profil (/u/:username/globe) : planisphère 2D
// (Leaflet, léger) ou globe 3D (Cesium, lourd — ne marche pas ou rame sur certains téléphones).
// 2D par défaut. Choix mémorisé sur l'appareil (c'est l'appareil qui encaisse ou non la 3D) et
// appliqué à tous les globes consultés, le sien comme ceux des autres.

export type GlobeViewMode = '2d' | '3d'

const STORAGE_KEY = 'photomap.globeViewMode'

const read = (): GlobeViewMode => {
  try {
    return localStorage.getItem(STORAGE_KEY) === '3d' ? '3d' : '2d'
  } catch {
    return '2d'
  }
}

// État commun à tous les globes ouverts.
const mode = ref<GlobeViewMode>(read())

export const useGlobeViewMode = () => {
  const setMode = (value: GlobeViewMode) => {
    mode.value = value
    try {
      localStorage.setItem(STORAGE_KEY, value)
    } catch {
      // stockage indisponible (navigation privée) : le choix vaut pour cette visite seulement
    }
  }
  return { mode, setMode }
}
