import { computed, ref } from 'vue'
import { useDisplay } from 'vuetify'

// Affichage de la page Albums d'un profil (/u/:username/albums) : liste par année (lisible, rapide)
// ou bibliothèque en étagères (le beau rendu, avec les objets exposés). Sans choix enregistré :
// liste sur téléphone (l'étagère y est lourde), étagère sur PC. Le choix fait avec la bascule est
// mémorisé sur l'appareil et vaut pour toutes les pages Albums, la sienne comme celles des autres
// (même principe que le globe 2D / 3D, useGlobeViewMode.ts).

export type AlbumsViewMode = 'list' | 'shelf'

const STORAGE_KEY = 'photomap.albumsViewMode'

const read = (): AlbumsViewMode | null => {
  try {
    const value = localStorage.getItem(STORAGE_KEY)
    return value === 'list' || value === 'shelf' ? value : null
  } catch {
    return null
  }
}

// Choix commun à toutes les pages Albums ouvertes (null : pas encore choisi sur cet appareil).
const chosen = ref<AlbumsViewMode | null>(read())

export const useAlbumsViewMode = () => {
  const { mobile } = useDisplay()
  const mode = computed<AlbumsViewMode>(() => chosen.value ?? (mobile.value ? 'list' : 'shelf'))
  const setMode = (value: AlbumsViewMode) => {
    chosen.value = value
    try {
      localStorage.setItem(STORAGE_KEY, value)
    } catch {
      // stockage indisponible (navigation privée) : le choix vaut pour cette visite seulement
    }
  }
  return { mode, setMode }
}
