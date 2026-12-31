import { ref } from 'vue'

// Affichage de ses propres albums (/u/:username/albums), choisi dans la fenêtre « Affichage »
// (ModalAlbumsView.vue) :
// - list : grille par année (par défaut) ;
// - years : une ligne défilante par année ;
// - countries : une ligne défilante par pays, du plus au moins d'albums.
// À part, « Affichage simplifié » (activé par défaut) : tuiles simples, sinon chaque album avec son
// design (livre, polaroïd…), dans les trois affichages.
// Les choix sont mémorisés sur l'appareil ; chez un autre, l'affichage est fixe (VoyagesListPage.vue) (même principe que le globe 2D / 3D, useGlobeViewMode.ts).

const MODES = ['list', 'years', 'countries'] as const
export type AlbumsViewMode = (typeof MODES)[number]

const STORAGE_KEY = 'photomap.albumsViewMode'

const SIMPLIFIED_KEY = 'photomap.albumsSimplified'

const readSimplified = (): boolean => {
  try {
    return localStorage.getItem(SIMPLIFIED_KEY) !== 'false'
  } catch {
    return true
  }
}

const read = (): AlbumsViewMode => {
  try {
    const value = localStorage.getItem(STORAGE_KEY)
    return MODES.find((mode) => mode === value) ?? 'list'
  } catch {
    return 'list'
  }
}

// Choix commun à toutes les pages Albums ouvertes.
const mode = ref<AlbumsViewMode>(read())
const simplified = ref(readSimplified())

const store = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value)
  } catch {
    // stockage indisponible (navigation privée) : le choix vaut pour cette visite seulement
  }
}

export const useAlbumsViewMode = () => {
  const setMode = (value: AlbumsViewMode) => {
    mode.value = value
    store(STORAGE_KEY, value)
  }
  const setSimplified = (value: boolean) => {
    simplified.value = value
    store(SIMPLIFIED_KEY, String(value))
  }
  return { mode, setMode, simplified, setSimplified }
}
