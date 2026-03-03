<template>
  <v-container fluid class="pa-0 mb-5">
    <v-row>
      <v-col>
        <v-row>
          <v-col class="pa-3">
            <VoyagesActionBar :all-voyages="allVoyages" />
          </v-col>
        </v-row>
        <v-col class="d-flex align-center justify-center ga-3">
          <BaseBtnSecondary :prepend-icon="mdiTune" text="Filtres" @click="openFilters()" />
          <BaseBtnPrimary
            v-if="isAuthenticated"
            @click="openAddVoyageModal"
            text="Ajouter un voyage"
            :append-icon="mdiPlus"
          />
        </v-col>
        <template v-if="displayedVoyages.length">
          <div v-for="[year, groupedByYear] in voyagesByYear" :key="year">
            <v-row class="my-6 justify-center">
              <v-col class="text-center">
                <BaseDivider class="ma-5" />
                <BaseTypography :text="String(year)" :variant="ITypographyVariant.h1" class="font-weight-bold" />
              </v-col>
            </v-row>
            <v-row>
              <v-col v-for="voyage in groupedByYear" :key="voyage.id" cols="12" sm="6" md="4" lg="4" xl="4" class="px-4">
                <VoyageCard :card-infos="voyage" @image-settled="onImageSettled" />
              </v-col>
            </v-row>
          </div>
        </template>
        <v-row class="d-flex flex-column align-center justify-center mb-3" v-else>
          <v-icon :icon="mdiAlertCircleOutline" color="red500" size="large" />
          <BaseTypography
            class="text-red500 font-weight-bold"
            text="Aucun voyage ne correspond aux critères de recherche"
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
import bus from '@/bus/EventBus'
import EventBusName from '@/bus/EventBusName'
import BaseDivider from '@/components/ui-kit/containment/BaseDivider.vue'
import { useGetVoyagesList } from '@/composables/voyages/useGetVoyagesList'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { useFilterVoyagesStore } from '@/stores/filterVoyagesStore'
import { useGlobalStore } from '@/stores/globalStore'
import useModalStore from '@/stores/modalStore'
import { useLoaderStore } from '@/stores/loaderStore'
import { mdiAlertCircleOutline, mdiPlus, mdiTune } from '@mdi/js'
import { storeToRefs } from 'pinia'
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import ModalAddVoyage from './components/ModalAddVoyage.vue'
import VoyageCard from './components/VoyageCard.vue'
import VoyagesActionBar from './components/VoyagesListActionBar.vue'
import type { IVoyage } from './interfaces/IVoyage'
import { useAuthStore } from '@/stores/authStore'

// const { mdAndDown } = useDisplay()
// const { lgAndDown } = useDisplay()
const { voyageListFilter } = storeToRefs(useFilterVoyagesStore())
const { toggle_sidebar } = storeToRefs(useGlobalStore())
const modalStore = useModalStore()
const loaderStore = useLoaderStore()
const { getVoyagesList } = useGetVoyagesList()
const authStore = useAuthStore()
const isAuthenticated = computed(() => authStore.isAuthenticated)

const openFilters = () => {
  toggle_sidebar.value = true
}

const displayedVoyages = ref<IVoyage[]>([])
const allVoyages = ref<IVoyage[]>([])

const settledCount = ref(0)
let loaderTimeout: ReturnType<typeof setTimeout> | null = null

const onImageSettled = () => {
  settledCount.value++
  if (settledCount.value >= displayedVoyages.value.length) {
    if (loaderTimeout) clearTimeout(loaderTimeout)
    loaderStore.hide()
  }
}

const voyagesByYear = computed(() => {
  const grouped: Record<number, IVoyage[]> = {}

  displayedVoyages.value.forEach((voyage) => {
    const parseDate = (dateStr: string) => {
      const parts = dateStr.split('-').map(Number)
      return parts[2] || 0
    }
    const year = parseDate(voyage.startDate)
    if (!grouped[year]) {
      grouped[year] = []
    }
    grouped[year].push(voyage)
  })

  // Trier les années par ordre décroissant (plus récent d'abord)
  return Object.keys(grouped)
    .map(Number)
    .sort((a, b) => b - a)
    .reduce(
      (result: [number, IVoyage[]][], year) => {
        result.push([year, grouped[year]!])
        return result
      },
      [] as [number, IVoyage[]][]
    )
})

bus.on(EventBusName.TRIGGER_SEARCH_VOYAGES, async () => {
  reloadList()
})

const reloadList = async () => {
  allVoyages.value = await getVoyagesList()
}

const openAddVoyageModal = () => {
  modalStore.open({
    component: ModalAddVoyage
  })
}

const updateFilters = async () => {
  const filterType = (voyageListFilter.value?.type ?? []).map((t: string) => t.toLowerCase())
  const filterParticipants = (voyageListFilter.value?.participants ?? []).map((p: string) => p.toUpperCase())
  const filterCountry = (voyageListFilter.value?.country ?? '').toUpperCase()
  const filterLocation = (voyageListFilter.value?.location ?? '').toUpperCase()
  const filterStartDate = voyageListFilter.value?.startDate ?? ''
  const filterEndDate = voyageListFilter.value?.endDate ?? ''

  displayedVoyages.value = allVoyages.value.filter((voyage: IVoyage) => {
    let match = true
    // Type
    if (filterType.length) {
      match = match && filterType.includes(voyage.type.toLowerCase())
    }
    // Participants: tableau
    if (filterParticipants.length && Array.isArray(voyage.participants)) {
      const voyageParticipants = voyage.participants.map((p) => p.toUpperCase())
      match = match && filterParticipants.every((p: string) => voyageParticipants.includes(p))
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
    // Vérifier le chevauchement: voyage doit finir après le début du filtre ET commencer avant la fin du filtre
    if (filterStartDate && voyage.endDate) {
      const norm = (d: string) => d.replace(/\//g, '-')
      const [d1, m1, y1] = norm(filterStartDate).split('-')
      const [d2, m2, y2] = norm(voyage.endDate).split('-')
      const filterDate = new Date(`${y1}-${m1}-${d1}`)
      const voyageEndDate = new Date(`${y2}-${m2}-${d2}`)
      match = match && voyageEndDate >= filterDate
    }
    if (filterEndDate && voyage.startDate) {
      const norm = (d: string) => d.replace(/\//g, '-')
      const [d1, m1, y1] = norm(filterEndDate).split('-')
      const [d2, m2, y2] = norm(voyage.startDate).split('-')
      const filterDate = new Date(`${y1}-${m1}-${d1}`)
      const voyageStartDate = new Date(`${y2}-${m2}-${d2}`)
      match = match && voyageStartDate <= filterDate
    }
    return match
  })

  // Trier par date de début du plus récent au plus ancien
  displayedVoyages.value.sort((a: IVoyage, b: IVoyage) => {
    const parseDate = (dateStr: string) => {
      const [day, month, year] = dateStr.split('-').map(Number)
      return new Date(year || 0, (month || 1) - 1, day || 1).getTime()
    }
    return parseDate(b.startDate) - parseDate(a.startDate)
  })
}

watch(voyageListFilter, () => updateFilters(), { deep: true })

onMounted(async () => {
  loaderStore.show()
  await reloadList()
  updateFilters()
  if (!displayedVoyages.value.length) {
    loaderStore.hide()
    return
  }
  loaderTimeout = setTimeout(() => loaderStore.hide(), 10_000)
})

onUnmounted(() => {
  if (loaderTimeout) {
    clearTimeout(loaderTimeout)
  }
})
</script>
