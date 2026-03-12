import type { IAdressesFilter } from '@/views/adressesPage/interfaces/IAdressesFilter'
import { defineStore } from 'pinia'
import { ref } from 'vue'

export const useFilterAdressesStore = defineStore('filterAdressesStore', () => {
  const adressesFilter = ref<IAdressesFilter | undefined>()

  const defaultAdressesFilter = ref<IAdressesFilter>({
    typeOfAdress: [],
    title: '',
    locationName: ''
  })

  const setAdressesFilter = (_payload: IAdressesFilter | undefined) => {
    adressesFilter.value = _payload
  }

  const resetAdressesFilter = () => {
    adressesFilter.value = defaultAdressesFilter.value
  }

  return {
    adressesFilter,
    setAdressesFilter,
    defaultAdressesFilter,
    resetAdressesFilter
  }
})
