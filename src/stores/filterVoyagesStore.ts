import type { IVoyageFilter } from '@/views/voyagesPage/composables/useGetDataVoyages'
import { defineStore } from 'pinia'
import { ref } from 'vue'

export const useFilterVoyagesStore = defineStore('filterVoyagesStore', () => {
  const voyageListFilter = ref<IVoyageFilter | undefined>()

  const defaultVoyageListFilter = ref<IVoyageFilter>({
    country: '',
    locations: '',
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

  return {
    voyageListFilter,
    setVoyageListFilter,
    defaultVoyageListFilter,
    resetVoyageListFilter
  }
})
