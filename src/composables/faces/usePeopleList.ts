import type { IFacePerson } from '@/interfaces/IFace'
import { listPeople } from '@/services/facesService'
import { ref } from 'vue'

// Ses personnes (avatars, noms, nombre de photos), partagées par le filtre de « Mes photos », la
// page « Personnes » et le choix d'une personne pour un visage. Relues après chaque identification.
const people = ref<IFacePerson[]>([])
const loaded = ref(false)
let loading: Promise<void> | null = null

const load = (force = false): Promise<void> => {
  if (loading) return loading
  if (loaded.value && !force) return Promise.resolve()
  loading = listPeople()
    .then((list) => {
      people.value = list
      loaded.value = true
    })
    .catch(() => {
      // Liste gardée telle quelle.
    })
    .finally(() => {
      loading = null
    })
  return loading
}

export function usePeopleList() {
  return { people, loaded, load, reload: () => load(true) }
}
