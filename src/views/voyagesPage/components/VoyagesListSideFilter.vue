<template>
  <div class="side-filter-root">
    <div class="filter-scroll-area">
      <v-row class="d-flex flex-column ma-4 justify-center ga-1">
        <div class="d-flex flex-column align-center mt-5">
          <BaseTypography
            :variant="ITypographyVariant.body1"
            text="Filtrer les albums"
            class="my-1 ml-1 font-weight-semiBold text-black300"
          />
          <v-icon :icon="mdiArrowDownThin" color="primary" class="mr-3" />
        </div>

        <BaseExpansionPanels
          class="filter-panel"
          :open="true"
          disabled
          color="primary"
          border-color="primary"
          :hide-actions="true"
        >
          <template #expansion-panel-title>
            <div class="d-flex align-center w-100">
              <v-icon :icon="mdiMapMarkerRadius" color="black500" />
              <BaseTypography
                :variant="ITypographyVariant.body2"
                text="Localisation"
                class="ml-2 font-weight-semiBold text-black300"
              />
            </div>
          </template>

          <template #expansion-panel-text>
            <div class="d-flex flex-column mb-2 ga-3">
              <BaseInputAutocomplete
                v-model="tempVoyageListFilter.country"
                :items="optionsPays"
                label="Pays"
                :density="DENSITY.COMFORTABLE"
                hide-details="auto"
                no-data-text="Aucune donnée disponible"
              />
              <BaseInputAutocomplete
                v-model="tempVoyageListFilter.location"
                :items="optionsLocation"
                label="Lieu"
                :density="DENSITY.COMFORTABLE"
                hide-details="auto"
                no-data-text="Aucune donnée disponible"
              />
            </div>
            <div
              v-if="tempVoyageListFilter.location?.length || tempVoyageListFilter.country?.length"
              class="d-flex justify-center w-100 mt-2"
            >
              <BaseBtnSecondary
                :prepend-icon="mdiClose"
                text="Supprimer ce filtre"
                density="compact"
                color="transparent"
                class="pa-0 ma-0 text-decoration-underline border-0 shadow-none bg-transparent"
                style="background: transparent; border: none; box-shadow: none; min-width: unset"
                @click="clearLocationFilter"
              />
            </div>
          </template>
        </BaseExpansionPanels>

        <BaseExpansionPanels
          class="filter-panel"
          :open="true"
          disabled
          color="primary"
          border-color="primary"
          :hide-actions="true"
        >
          <template #expansion-panel-title>
            <div class="d-flex align-center w-100">
              <v-icon :icon="mdiCalendarClock" color="black500" />
              <BaseTypography
                :variant="ITypographyVariant.body2"
                text="Dates"
                class="ml-2 font-weight-semiBold text-black300"
              />
            </div>
          </template>
          <template #expansion-panel-text>
            <div class="d-flex flex-column mb-2 ga-3">
              <BaseInputDate
                v-model:selected-dates="selectedFinDates"
                :datepicker="dynamicDatePickerProps"
                label="Sélectionner des dates"
                :density="DENSITY.COMFORTABLE"
                hide-details="auto"
                class="date-input-multiline"
              />
            </div>
            <div v-if="optionsYears.length > 1" class="d-flex flex-column mb-2 ga-2 mt-3">
              <BaseTypography
                :variant="ITypographyVariant.body2"
                text="Filtrer par année"
                class="font-weight-semiBold text-black300"
              />
              <div class="d-flex flex-row flex-wrap ga-2">
                <BaseInputCheckboxes
                  v-for="option in optionsYears"
                  :id="`filter-year-field-${option.value}`"
                  :key="`filter-year-field-${option.value}`"
                  v-model="selectedYears"
                  :label="option.label"
                  :value="option.value"
                  :density="DENSITY.COMPACT"
                  color="primary"
                  hide-details="auto"
                />
              </div>
            </div>
            <div
              v-if="tempVoyageListFilter.startDate.length || tempVoyageListFilter.endDate.length"
              class="d-flex justify-center w-100 mt-2"
            >
              <BaseBtnSecondary
                :prepend-icon="mdiClose"
                text="Supprimer ce filtre"
                density="compact"
                color="transparent"
                class="pa-0 ma-0 text-decoration-underline border-0 shadow-none bg-transparent"
                style="background: transparent; border: none; box-shadow: none; min-width: unset"
                @click="clearDatesFilter()"
              />
            </div>
          </template>
        </BaseExpansionPanels>

        <BaseExpansionPanels
          class="filter-panel"
          :open="true"
          disabled
          color="primary"
          border-color="primary"
          :hide-actions="true"
        >
          <template #expansion-panel-title>
            <div class="d-flex align-center w-100">
              <v-icon :icon="mdiTagMultiple" color="black500" />
              <BaseTypography
                :variant="ITypographyVariant.body2"
                text="Tags"
                class="ml-2 font-weight-semiBold text-black300"
              />
            </div>
          </template>

          <template #expansion-panel-text>
            <BaseInputAutocomplete
              v-model="tempVoyageListFilter.tags"
              :items="sortedInterests"
              label="Tags"
              multiple
              chips
              closable-chips
              :density="DENSITY.COMFORTABLE"
              hide-details="auto"
              no-data-text="Aucune donnée disponible"
            >
              <template #item="{ item, props: itemProps }">
                <v-list-item v-bind="itemProps" :prepend-icon="item.icon" :title="item.label" />
              </template>
              <template #chip="{ item, props: chipProps }">
                <v-chip v-bind="chipProps" :prepend-icon="item.icon" :text="item.label" />
              </template>
            </BaseInputAutocomplete>
            <div v-if="tempVoyageListFilter.tags.length" class="d-flex flex-column justify-center w-100 mt-2">
              <BaseDivider class="mb-2" />
              <!-- @mousedown.prevent plutôt que @click : tant que le champ Tags garde le focus
                   (menu ouvert, ou juste refermé au clavier), le premier clic sur ce bouton est
                   d'abord consommé par la fermeture/le blur du menu Vuetify et n'atteint jamais le
                   handler @click. .prevent sur mousedown coupe ce blur natif et déclenche l'action
                   immédiatement, avant que Vuetify n'ait la main sur cet événement. -->
              <BaseBtnSecondary
                :prepend-icon="mdiClose"
                text="Supprimer ce filtre"
                density="compact"
                color="transparent"
                class="pa-0 ma-0 text-decoration-underline border-0 shadow-none bg-transparent"
                style="background: transparent; border: none; box-shadow: none; min-width: unset"
                @mousedown.prevent="tempVoyageListFilter.tags = []"
              />
            </div>
          </template>
        </BaseExpansionPanels>
      </v-row>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { IDatePickerProps } from '@/components/ui-kit/customs/base-input-date/components/BaseDatePicker.vue'
import { PHOTOGRAPHY_INTERESTS } from '@/constants/photographyInterests'
import { dateFormat, parseStrDate } from '@/helpers/Date.helper'
import { DENSITY } from '@/interfaces/Density'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { useFilterVoyagesStore } from '@/stores/filterVoyagesStore'
import { useGlobalStore } from '@/stores/globalStore'
import { mdiArrowDownThin, mdiCalendarClock, mdiClose, mdiMapMarkerRadius, mdiTagMultiple } from '@mdi/js'
import { storeToRefs } from 'pinia'
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import type { IVoyageFilter } from '../interfaces/IvoyageFilter'

// Tags du filtre par ordre alphabétique (accents ignorés).
const sortedInterests = [...PHOTOGRAPHY_INTERESTS].sort((a, b) => a.label.localeCompare(b.label, 'fr', { sensitivity: 'base' }))

interface VoyageData {
  id: number
  title: string
  folder: string
  picture: string
  resume: string
  countries: string[]
  locations: string[]
  startDate: string
  endDate: string
}

const props = defineProps<{ username: string }>()

const { voyageListFilter } = storeToRefs(useFilterVoyagesStore())
const { toggle_sidebar, sidebarPendingChanges, sidebarApplyAction, sidebarShowReset, sidebarResetAction } =
  storeToRefs(useGlobalStore())
const { setVoyageListFilter } = useFilterVoyagesStore()

const emit = defineEmits(['update-filters'])

const defaultVoyageListFilter: IVoyageFilter = {
  country: '',
  location: '',
  startDate: '',
  endDate: '',
  tags: []
}

const tempVoyageListFilter = ref<IVoyageFilter>({ ...defaultVoyageListFilter })

const selectedFinDates = ref<Date[]>([])

const selectedYears = ref<string[]>([])

const formattedDataVoyages = ref<VoyageData[]>([])

// Fonction pour construire les options à partir de dataVoyages.json
const buildCountryOptions = () => {
  const countries = new Set<string>()
  formattedDataVoyages.value.forEach((voyage: VoyageData) => {
    voyage.countries.forEach((country) => countries.add(country))
  })
  return Array.from(countries)
    .map((country) => ({
      label: country,
      value: country.toUpperCase()
    }))
    .sort((a, b) => a.label.localeCompare(b.label, 'fr'))
}

const buildLocationOptions = () => {
  const locations: { label: string; value: string; countries: string[] }[] = []
  const seen = new Set<string>()

  formattedDataVoyages.value.forEach((voyage: VoyageData) => {
    voyage.locations.forEach((location) => {
      if (!seen.has(location)) {
        seen.add(location)
        locations.push({
          label: location,
          value: location.toUpperCase(),
          countries: voyage.countries.map((c) => c.toUpperCase())
        })
      }
    })
  })

  return locations.sort((a, b) => a.label.localeCompare(b.label, 'fr'))
}

const buildYearOptions = () => {
  const years = new Set<string>()
  formattedDataVoyages.value.forEach((voyage: VoyageData) => {
    const startYear = voyage.startDate.split('-')[2]
    const endYear = voyage.endDate.split('-')[2]
    if (startYear) years.add(startYear)
    if (endYear) years.add(endYear)
  })
  return Array.from(years)
    .map((year) => ({
      label: year,
      value: year
    }))
    .sort((a, b) => parseInt(b.value) - parseInt(a.value))
}

const optionsPays = computed(() => buildCountryOptions())

const locations = computed(() => buildLocationOptions())

const optionsLocation = computed(() => {
  const filtered = tempVoyageListFilter.value.country
    ? locations.value.filter((location) => location.countries.includes((tempVoyageListFilter.value.country || '').toUpperCase()))
    : locations.value
  return filtered.sort((a, b) => a.label.localeCompare(b.label, 'fr'))
})

const optionsYears = computed(() => buildYearOptions())

const dynamicDatePickerProps = computed(() => {
  if (selectedYears.value.length === 0) {
    return {
      multiple: 'range',
      max: new Date()
    } as IDatePickerProps
  }

  const yearStr = selectedYears.value[0]
  if (!yearStr) {
    return {
      multiple: 'range',
      max: new Date()
    } as IDatePickerProps
  }

  const year = parseInt(yearStr)
  return {
    multiple: 'range',
    min: new Date(year, 0, 1),
    max: new Date(year, 11, 31)
  } as IDatePickerProps
})

const clearLocationFilter = () => {
  tempVoyageListFilter.value.country = ''
  tempVoyageListFilter.value.location = ''
}

// Contrairement à hasPendingChanges (le brouillon en cours d'édition), reflète le filtre
// réellement appliqué — c'est cette condition qui pilote le bouton "Réinitialiser les filtres"
// du pied de la sidebar (cf. sidebarShowReset ci-dessous), pas le brouillon.
const isAppliedFilterActive = computed(() => {
  const f = voyageListFilter.value
  if (!f) return false
  return !!(f.country || f.location || f.startDate || f.endDate || f.tags.length)
})

const resetAllFilters = () => {
  tempVoyageListFilter.value = { ...defaultVoyageListFilter }
  selectedFinDates.value = []
  selectedYears.value = []
  setVoyageListFilter(defaultVoyageListFilter)
  emit('update-filters')
  toggle_sidebar.value = false
}

const hasPendingChanges = computed(() => {
  const temp = tempVoyageListFilter.value
  const applied = voyageListFilter.value ?? defaultVoyageListFilter
  return (
    temp.country !== applied.country ||
    temp.location !== applied.location ||
    temp.startDate !== applied.startDate ||
    temp.endDate !== applied.endDate ||
    JSON.stringify(temp.tags) !== JSON.stringify(applied.tags)
  )
})

const applyFilters = () => {
  prepareFilterDates()
  setVoyageListFilter(tempVoyageListFilter.value)
  emit('update-filters')
  toggle_sidebar.value = false
}

const clearDatesFilter = () => {
  tempVoyageListFilter.value.startDate = ''
  tempVoyageListFilter.value.endDate = ''
  selectedFinDates.value = []
  selectedYears.value = []
}

const formatDateIfExists = (dates: unknown, index: number): string =>
  Array.isArray(dates) && dates[index] ? dateFormat(dates[index]) : ''

const prepareFilterDates = () => {
  tempVoyageListFilter.value.startDate = formatDateIfExists(selectedFinDates.value, 0)
  tempVoyageListFilter.value.endDate = formatDateIfExists(selectedFinDates.value, 1)
}

// AppSidebar.vue (générique) affiche le bouton "Appliquer" au lieu de "Fermer" quand
// sidebarPendingChanges est vrai, et l'appelle via sidebarApplyAction — évite un second bouton
// dupliqué dans ce composant.
watch(hasPendingChanges, (value) => (sidebarPendingChanges.value = value), { immediate: true })
watch(isAppliedFilterActive, (value) => (sidebarShowReset.value = value), { immediate: true })
sidebarApplyAction.value = applyFilters
sidebarResetAction.value = resetAllFilters

onUnmounted(() => {
  sidebarPendingChanges.value = false
  sidebarApplyAction.value = null
  sidebarShowReset.value = false
  sidebarResetAction.value = null
})

onMounted(async () => {
  const apiBase = import.meta.env.VITE_API_URL || '/api'
  // Sans `username`, l'API renvoie tous les voyages publics de tous les utilisateurs — les
  // options de filtre (lieux/pays/années) doivent être scopées au profil consulté.
  const token = localStorage.getItem('authToken')
  const dataVoyagesResponse = await fetch(`${apiBase}/voyages?username=${encodeURIComponent(props.username)}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  })
  formattedDataVoyages.value = await dataVoyagesResponse.json()

  tempVoyageListFilter.value = { ...(voyageListFilter.value ?? defaultVoyageListFilter) }

  const dates: Date[] = []
  if (tempVoyageListFilter.value.startDate) {
    dates.push(parseStrDate(tempVoyageListFilter.value.startDate))
  }
  if (tempVoyageListFilter.value.endDate) {
    dates.push(parseStrDate(tempVoyageListFilter.value.endDate))
  }
  if (dates.length === 2) {
    selectedFinDates.value = dates

    // Restore selectedYears if dates correspond to full year(s)
    const startDate = dates[0]
    const endDate = dates[1]

    if (startDate && endDate) {
      // Check if start is 01/01 and end is 31/12
      const isFullYears =
        startDate.getMonth() === 0 && startDate.getDate() === 1 && endDate.getMonth() === 11 && endDate.getDate() === 31

      if (isFullYears) {
        const startYear = startDate.getFullYear()
        const endYear = endDate.getFullYear()
        const years: string[] = []

        for (let year = startYear; year <= endYear; year++) {
          years.push(year.toString())
        }

        selectedYears.value = years
      }
    }
  }
})

watch(
  () => toggle_sidebar.value,
  (isOpen) => {
    if (!isOpen) {
      const f = voyageListFilter.value ?? defaultVoyageListFilter
      tempVoyageListFilter.value = { ...f }
      const dates: Date[] = []
      if (f.startDate) dates.push(parseStrDate(f.startDate))
      if (f.endDate) dates.push(parseStrDate(f.endDate))
      selectedFinDates.value = dates.length === 2 ? dates : []
      if (!f.startDate && !f.endDate) selectedYears.value = []
    }
  }
)

watch(
  () => voyageListFilter.value,
  (newFilter) => {
    const f = newFilter ?? defaultVoyageListFilter
    tempVoyageListFilter.value = { ...f }
    const dates: Date[] = []
    if (f.startDate) dates.push(parseStrDate(f.startDate))
    if (f.endDate) dates.push(parseStrDate(f.endDate))
    selectedFinDates.value = dates.length === 2 ? dates : []
    if (!f.startDate && !f.endDate) selectedYears.value = []
  },
  { deep: true }
)

watch(
  () => tempVoyageListFilter.value.country,
  () => {
    if (
      tempVoyageListFilter.value.location &&
      !optionsLocation.value.some((option) => option.value === tempVoyageListFilter.value.location)
    ) {
      tempVoyageListFilter.value.location = ''
    }
  }
)

watch(
  () => selectedFinDates.value,
  () => {
    prepareFilterDates()
  }
)

watch(
  () => selectedYears.value,
  () => {
    if (selectedYears.value.length === 0) {
      selectedFinDates.value = []
      tempVoyageListFilter.value.startDate = ''
      tempVoyageListFilter.value.endDate = ''
    } else {
      const years = selectedYears.value.map((y) => parseInt(y)).sort((a, b) => a - b)
      const minYear = years[0] ?? new Date().getFullYear()
      const maxYear = years[years.length - 1] ?? new Date().getFullYear()

      const startDate = new Date(minYear, 0, 1)
      const endDate = new Date(maxYear, 11, 31)

      selectedFinDates.value = [startDate, endDate]
      tempVoyageListFilter.value.startDate = dateFormat(startDate)
      tempVoyageListFilter.value.endDate = dateFormat(endDate)
    }
  }
)
</script>

<style scoped>
.filter-panel {
  border-width: 3px !important;
  border-color: rgb(var(--v-theme-primary)) !important;
}

.side-filter-root {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
}

.filter-scroll-area {
  flex: 1;
  overflow-y: auto;
  scrollbar-width: none;

  &::-webkit-scrollbar {
    display: none;
  }
}

</style>
