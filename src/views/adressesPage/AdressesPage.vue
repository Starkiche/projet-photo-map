<template>
  <v-container fluid class="pa-0 mb-5">
    <v-row>
      <v-col cols="2"> Filter </v-col>
      <v-col>
        <v-row>
          <v-col class="pa-3"> ActionBar </v-col>
        </v-row>
        <template v-if="true"> display voyage </template>
        <v-row class="d-flex flex-column align-center justify-center mb-3" v-else>
          <v-icon :icon="mdiAlertCircleOutline" color="red500" size="large" />
          <BaseTypography
            class="text-red500 font-weight-bold"
            text="Aucune adresse ne correspond aux critères de recherche"
            :variant="ITypographyVariant.h2"
          />
          <BaseTypography
            class="text-black700 font-weight-bold"
            text="Si vous avez appliqué des filtres, essayez de les changer ou supprimez-les"
            :variant="ITypographyVariant.h4"
          />
          <img src="@/assets/images/ileDeserte.png" id="no_result_voyage" height="400px" alt="photo-no-result" />
        </v-row>
      </v-col>
    </v-row>
  </v-container>
</template>

<script setup lang="ts">
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { useFilterAdressesStore } from '@/stores/filterAdressesStore'
import { mdiAlertCircleOutline } from '@mdi/js'
import { storeToRefs } from 'pinia'
import { onMounted, ref } from 'vue'
import type { IAdresse } from './interfaces/IAdresse'

// const { mdAndDown } = useDisplay()
// const { lgAndDown } = useDisplay()
const { adressesFilter } = storeToRefs(useFilterAdressesStore())

const displayedAdresses = ref<IAdresse[]>([])
const allAdresses = ref<IAdresse[]>([])

const reloadList = async () => {
  const dataVoyages = await fetch('/voyages/dataVoyages.json')
  const formattedDataVoyages = await dataVoyages.json()
  allAdresses.value = formattedDataVoyages
}

const updateFilters = async () => {
  const filterTypeOfAdress = (adressesFilter.value?.typeOfAdress ?? []).map((t: string) => t.toLowerCase())
  const filterNameOfAdress = (adressesFilter.value?.title ?? '').toUpperCase()
  const filterLocationName = (adressesFilter.value?.locationName ?? '').toUpperCase()

  displayedAdresses.value = allAdresses.value.filter((adress: IAdresse) => {
    let match = true
    if (filterTypeOfAdress.length) {
      match = match && filterTypeOfAdress.includes(adress.typeOfAdress.toLowerCase())
    }
    if (filterNameOfAdress && adress.title) {
      match = match && adress.title.toUpperCase() === filterNameOfAdress
    }
    if (filterLocationName && Array.isArray(adress.locationName)) {
      match = match && adress.locationName.toUpperCase() === filterLocationName
    }
    return match
  })

  return displayedAdresses
}

onMounted(async () => {
  await reloadList()
  updateFilters()
})
</script>
