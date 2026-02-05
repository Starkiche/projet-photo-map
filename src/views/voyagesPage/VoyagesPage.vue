<template>
  <v-container fluid class="pa-0 ma-0">
    <v-row>
      <v-col cols="2">
        <VoyagesListFilter1 @update-filters="updateFilters()" />
      </v-col>
      <v-col>
        <v-row>
          <v-row>
            <v-col :class="`${mdAndDown ? 'pa-0' : ''}`">
              <VoyagesActionBar @reload-list="reloadList" />
            </v-col>
          </v-row>

          <v-row>
            <v-col v-for="voyage in displayedVoyages" :key="voyage.title" cols="12" sm="6" md="4" lg="4" xl="4">
              <VoyageCard :card-infos="voyage" />
            </v-col>
          </v-row>
        </v-row>
      </v-col>
    </v-row>
  </v-container>
</template>

<script setup lang="ts">
import bus from '@/bus/EventBus'
import EventBusName from '@/bus/EventBusName'
import { useDisplay } from 'vuetify'
import VoyagesActionBar from './components/VoyagesActionBar.vue'
import { useGetDataVoyages, type IVoyage } from './composables/useGetDataVoyages'
import { onMounted, ref } from 'vue'

import VoyageCard from './components/VoyageCard.vue'
import VoyagesListFilter1 from './components/VoyagesListFilter1.vue'
import { useFilterVoyagesStore } from '@/stores/filterVoyagesStore'
import { storeToRefs } from 'pinia'

const { mdAndDown } = useDisplay()
// const { lgAndDown } = useDisplay()
const { voyageListFilter } = storeToRefs(useFilterVoyagesStore())

const displayedVoyages = ref<IVoyage[]>([])
const allVoyages = ref<IVoyage[]>([])

bus.on(EventBusName.TRIGGER_SEARCH_VOYAGES, async () => {
  reloadList()
})

const reloadList = async () => {
  allVoyages.value = useGetDataVoyages()
}

const updateFilters = async () => {
  const filterParticipants = (voyageListFilter.value?.participants ?? []).map((p) => p.toUpperCase())
  const filterBiome = (voyageListFilter.value?.biome ?? []).map((b) => b.toUpperCase())
  const filterCountry = (voyageListFilter.value?.country ?? '').toUpperCase()
  const filterLocation = (voyageListFilter.value?.location ?? '').toUpperCase()
  const filterStartDate = voyageListFilter.value?.startDate ?? ''
  const filterEndDate = voyageListFilter.value?.endDate ?? ''

  displayedVoyages.value = allVoyages.value.filter((voyage: IVoyage) => {
    let match = true
    // Participants: tableau
    if (filterParticipants.length && Array.isArray(voyage.participants)) {
      const voyageParticipants = voyage.participants.map((p) => p.toUpperCase())
      match = match && filterParticipants.every((p) => voyageParticipants.includes(p))
    }
    // Pays
    if (filterCountry && voyage.country) {
      match = match && voyage.country.toUpperCase() === filterCountry
    }
    // Lieu
    if (filterLocation && Array.isArray(voyage.locations)) {
      const voyageLocations = voyage.locations.map((l) => l.toUpperCase())
      match = match && voyageLocations.includes(filterLocation)
    }
    // Dates (accepte format DD-MM-YYYY ou DD/MM/YYYY)
    if (filterStartDate && voyage.startDate) {
      const norm = (d: string) => d.replace(/\//g, '-')
      const [d1, m1, y1] = norm(filterStartDate).split('-')
      const [d2, m2, y2] = norm(voyage.startDate).split('-')
      const filterDate = new Date(`${y1}-${m1}-${d1}`)
      const voyageDate = new Date(`${y2}-${m2}-${d2}`)
      match = match && voyageDate >= filterDate
    }
    if (filterEndDate && voyage.endDate) {
      const norm = (d: string) => d.replace(/\//g, '-')
      const [d1, m1, y1] = norm(filterEndDate).split('-')
      const [d2, m2, y2] = norm(voyage.endDate).split('-')
      const filterDate = new Date(`${y1}-${m1}-${d1}`)
      const voyageDate = new Date(`${y2}-${m2}-${d2}`)
      match = match && voyageDate <= filterDate
    }
    // Biome
    if (filterBiome.length && Array.isArray(voyage.biomes)) {
      const voyageBiomes = voyage.biomes.map((b) => b.toUpperCase())
      match = match && filterBiome.every((b) => voyageBiomes.includes(b))
    }
    return match
  })
}

onMounted(() => {
  allVoyages.value = useGetDataVoyages()
  updateFilters()
})
</script>
