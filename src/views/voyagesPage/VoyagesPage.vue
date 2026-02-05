<template>
  <v-container fluid class="pa-0 ma-0">
    <v-row>
      <v-col cols="2">
        <VoyagesListFilter1 />
      </v-col>
      <v-col>
        <v-row>
          <v-row>
            <v-col :class="`${mdAndDown ? 'pa-0' : ''}`">
              <VoyagesActionBar @reload-list="reloadList" />
            </v-col>
          </v-row>

          <v-row>
            <v-col v-for="voyage in dataVoyages" :key="voyage.title" cols="12" sm="6" md="4" lg="4" xl="4">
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

const { mdAndDown } = useDisplay()
// const { lgAndDown } = useDisplay()

const dataVoyages = ref<IVoyage[]>([])

bus.on(EventBusName.TRIGGER_SEARCH_VOYAGES, async () => {
  reloadList()
})

const reloadList = async () => {
  dataVoyages.value = useGetDataVoyages()
}

onMounted(() => {
  dataVoyages.value = useGetDataVoyages()
})

// watch(
//   () => [route?.query, sort.value],
//   async () => {
//     reloadList()
//   },
//   { deep: true, immediate: true }
// )
</script>
