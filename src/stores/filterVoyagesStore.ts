import type { IVoyage } from '@/views/voyagesPage/interfaces/IVoyage'
import type { IVoyageFilter } from '@/views/voyagesPage/interfaces/IvoyageFilter'
import { defineStore } from 'pinia'
import { ref } from 'vue'

export const useFilterVoyagesStore = defineStore('filterVoyagesStore', () => {
  const voyageListFilter = ref<IVoyageFilter | undefined>()
  // Recherche par nom (pré-filtres mobiles de la liste) : dans le store pour que la
  // feuille de filtres puisse compter les résultats avec les mêmes critères que la page.
  const voyageSearch = ref<string | null>('')
  const selectedVoyage = ref<IVoyage | undefined>()

  const defaultVoyageListFilter = ref<IVoyageFilter>({
    country: '',
    location: '',
    startDate: '',
    endDate: '',
    tags: [],
  })

  const setVoyageListFilter = (_payload: IVoyageFilter | undefined) => {
    voyageListFilter.value = _payload
  }

  const resetVoyageListFilter = () => {
    voyageListFilter.value = defaultVoyageListFilter.value
  }

  const setSelectedVoyage = (voyage: IVoyage | undefined) => {
    selectedVoyage.value = voyage
  }

  return {
    voyageListFilter,
    voyageSearch,
    setVoyageListFilter,
    defaultVoyageListFilter,
    resetVoyageListFilter,
    selectedVoyage,
    setSelectedVoyage
  }
})
