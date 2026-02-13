import type { IVoyage } from '@/views/voyagesPage/interfaces/IVoyage'
import type { IVoyageFilter } from '@/views/voyagesPage/interfaces/IvoyageFilter'
import { defineStore } from 'pinia'
import { ref } from 'vue'

export const useFilterVoyagesStore = defineStore('filterVoyagesStore', () => {
  const voyageListFilter = ref<IVoyageFilter | undefined>()
  const selectedVoyage = ref<IVoyage | undefined>()

  const defaultVoyageListFilter = ref<IVoyageFilter>({
    type: [],
    country: '',
    location: '',
    startDate: '',
    endDate: '',
    participants: [],
    biome: []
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
    setVoyageListFilter,
    defaultVoyageListFilter,
    resetVoyageListFilter,
    selectedVoyage,
    setSelectedVoyage
  }
})
