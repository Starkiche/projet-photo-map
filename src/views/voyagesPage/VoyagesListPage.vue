<template>
  <v-container fluid class="pa-0 mb-5">
    <!-- Hero parallax -->
    <div class="hero-parallax">
      <div class="hero-overlay">
        <BaseTypography text="Mes Voyages" :variant="ITypographyVariant.h1" class="hero-title" />
        <span class="hero-subtitle typewriter-text font-italic"
          >{{ typewriterDisplay }}<span class="typewriter-cursor" :class="{ visible: cursorVisible }">|</span></span
        >
      </div>
    </div>

    <v-row class="align-start">
      <!-- Colonne filtres (desktop uniquement) -->
      <v-col v-if="!mobile" cols="3" xl="2" class="filters-col">
        <VoyagesListSideFilter />
      </v-col>

      <!-- Colonne contenu principal -->
      <v-col :cols="mobile ? 12 : 9" :xl="mobile ? 12 : 10">
        <!-- Boutons : filtres (mobile seulement) + ajouter voyage -->
        <v-col class="d-flex align-center justify-center ga-3 my-2">
          <BaseBtnSecondary v-if="mobile" :prepend-icon="mdiTune" text="Filtres" @click="openFilters()" />
          <BaseBtnPrimary
            v-if="isAuthenticated"
            @click="openAddVoyageModal"
            text="Ajouter un voyage"
            :append-icon="mdiPlus"
          />
        </v-col>

        <!-- Filtres actifs -->
        <div v-if="activeFilterChips.length" class="d-flex flex-wrap ga-2 px-4 pb-2">
          <v-chip
            v-for="chip in activeFilterChips"
            :key="chip.key"
            closable
            size="small"
            color="#4a90d9"
            variant="flat"
            style="color: black"
            @click="removeFilter(chip.key)"
            @click:close="removeFilter(chip.key)"
          >
            {{ chip.label }}
          </v-chip>
        </div>

        <template v-if="displayedVoyages.length">
          <div v-for="[year, groupedByYear] in voyagesByYear" :key="year">
            <v-row class="my-6 justify-center">
              <v-col class="text-center">
                <BaseDivider class="ma-5" />
                <BaseTypography :text="String(year)" :variant="ITypographyVariant.h1" class="font-weight-bold" />
              </v-col>
            </v-row>
            <v-row>
              <v-col
                v-for="voyage in groupedByYear"
                :key="voyage.id"
                cols="12"
                sm="6"
                md="6"
                lg="6"
                xl="4"
                class="px-4"
              >
                <VoyageCard :card-infos="voyage" :max-width="360" :min-height="420" @image-settled="onImageSettled" />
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
    <v-btn :icon="mdiChevronUp" class="scroll-to-top" variant="elevated" color="primary" @click="scrollToTop()" />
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
import { mdiAlertCircleOutline, mdiChevronUp, mdiPlus, mdiTune } from '@mdi/js'
import { storeToRefs } from 'pinia'
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useDisplay } from 'vuetify'
import ModalAddVoyage from './components/ModalAddVoyage.vue'
import VoyageCard from './components/VoyageCard.vue'
import VoyagesListSideFilter from './components/VoyagesListSideFilter.vue'
import type { IVoyage } from './interfaces/IVoyage'
import { useAuthStore } from '@/stores/authStore'

const { mobile } = useDisplay()
const { voyageListFilter } = storeToRefs(useFilterVoyagesStore())
const { setVoyageListFilter } = useFilterVoyagesStore()
const { toggle_sidebar } = storeToRefs(useGlobalStore())

const activeFilterChips = computed(() => {
  const f = voyageListFilter.value
  if (!f) return []
  const chips: { key: string; label: string }[] = []
  f.type.forEach((t) => chips.push({ key: `type:${t}`, label: t.charAt(0) + t.slice(1).toLowerCase() }))
  if (f.country) chips.push({ key: 'country', label: f.country })
  if (f.location) chips.push({ key: 'location', label: f.location })
  if (f.startDate && f.endDate) chips.push({ key: 'dates', label: `${f.startDate} → ${f.endDate}` })
  else if (f.startDate) chips.push({ key: 'dates', label: `À partir du ${f.startDate}` })
  f.participants.forEach((p) => chips.push({ key: `participant:${p}`, label: p }))
  return chips
})

const removeFilter = (key: string) => {
  const f = { ...voyageListFilter.value! }
  if (key.startsWith('type:')) f.type = f.type.filter((t) => `type:${t}` !== key)
  else if (key === 'country') {
    f.country = ''
    f.location = ''
  } else if (key === 'location') f.location = ''
  else if (key === 'dates') {
    f.startDate = ''
    f.endDate = ''
  } else if (key.startsWith('participant:')) f.participants = f.participants.filter((p) => `participant:${p}` !== key)
  setVoyageListFilter(f)
}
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

// Typewriter
const typewriterDisplay = ref('')
const cursorVisible = ref(true)
let typewriterInterval: ReturnType<typeof setInterval> | null = null
let cursorInterval: ReturnType<typeof setInterval> | null = null

const buildTypewriterText = (voyages: IVoyage[]): string => {
  const voyageCount = voyages.filter((v) => v.type === 'voyage').length
  const countryCount = new Set(voyages.map((v) => v.country).filter(Boolean)).size
  const locationCount = new Set(voyages.flatMap((v) => v.locations ?? [])).size
  return `${voyageCount} voyages, ${countryCount} pays, ${locationCount} lieux...`
}

const startTypewriter = (text: string) => {
  typewriterDisplay.value = ''
  let index = 0
  cursorInterval = setInterval(() => {
    cursorVisible.value = !cursorVisible.value
  }, 500)
  typewriterInterval = setInterval(() => {
    if (index < text.length) {
      typewriterDisplay.value += text[index]
      index++
    } else {
      if (typewriterInterval) {
        clearInterval(typewriterInterval)
        typewriterInterval = null
      }
    }
  }, 75)
}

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
  startTypewriter(buildTypewriterText(allVoyages.value))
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

const scrollToTop = () => {
  document.getElementById('main')?.scrollTo({ top: 0, behavior: 'smooth' })
}

onUnmounted(() => {
  if (loaderTimeout) {
    clearTimeout(loaderTimeout)
  }
  if (typewriterInterval) {
    clearInterval(typewriterInterval)
  }
  if (cursorInterval) {
    clearInterval(cursorInterval)
  }
})
</script>

<style scoped lang="scss">
.hero-parallax {
  width: 100%;
  height: 70vh;
  background-image: url('https://pub-046187f87d9e416a862204dbce93e356.r2.dev/photos/background/voyagePage.webp');
  background-attachment: fixed;
  background-size: cover;
  background-position: center;
  position: relative;
}

.hero-overlay {
  position: absolute;
  inset: 0;
  background: rgba(0, 0, 0, 0.35);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
}

.hero-title {
  color: #fff !important;
  font-weight: 700;
  text-shadow: 0 2px 8px rgba(0, 0, 0, 0.5);
}

.typewriter-text {
  color: rgba(255, 255, 255, 0.85);
  text-shadow: 0 1px 4px rgba(0, 0, 0, 0.4);
  font-size: 1.5rem;
  font-weight: 400;
  font-family: 'Courier New', monospace;
  text-align: center;
  width: 100%;
  display: block;
}

.typewriter-cursor {
  opacity: 0;
  transition: opacity 0.1s;

  &.visible {
    opacity: 1;
  }
}

.scroll-to-top {
  position: fixed !important;
  bottom: 30px !important;
  right: 30px !important;
  z-index: 1000 !important;
}

@media (max-width: 1023px) {
  .scroll-to-top {
    bottom: 86px !important;
  }
}

.filters-col {
  position: sticky;
  top: 0;
  height: calc(100vh - 4rem);
  display: flex;
  flex-direction: column;
}
</style>
