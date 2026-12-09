<template>
  <div class="side-filter-root">
    <div class="filter-scroll-area">
      <div class="filter-sections">
        <!-- Pays : pastilles avec drapeau (plus rapide qu'une liste déroulante, et on voit d'un coup d'œil
             les pays de la bibliothèque). -->
        <section v-if="countryChips.length" class="filter-section">
          <header class="filter-section__head">
            <span class="filter-section__title"><v-icon :icon="mdiEarth" size="16" />Pays</span>
            <button v-if="tempVoyageListFilter.country" type="button" class="filter-section__clear" @click="clearLocationFilter">
              Effacer
            </button>
          </header>
          <div class="filter-chips">
            <PmChip
              v-for="country in countryChips"
              :key="country.value"
              size="sm"
              :active="tempVoyageListFilter.country === country.value"
              @click="toggleCountry(country.value)"
            >
              <img v-if="country.code" :src="getFlagUrl(country.code)" width="18" height="13" class="filter-flag" alt="" />
              {{ country.label }}
            </PmChip>
          </div>
        </section>

        <section class="filter-section">
          <header class="filter-section__head">
            <span class="filter-section__title"><v-icon :icon="mdiCalendarBlankOutline" size="16" />Période</span>
            <button v-if="tempVoyageListFilter.startDate.length || tempVoyageListFilter.endDate.length" type="button" class="filter-section__clear" @click="clearDatesFilter()">
              Effacer
            </button>
          </header>
          <div v-if="optionsYears.length > 1" class="filter-chips mb-3">
            <PmChip
              v-for="option in optionsYears"
              :key="`filter-year-field-${option.value}`"
              size="sm"
              :active="selectedYears.includes(option.value)"
              @click="toggleYear(option.value)"
            >
              {{ option.label }}
            </PmChip>
          </div>
          <BaseInputDate
            v-model:selected-dates="selectedFinDates"
            :datepicker="dynamicDatePickerProps"
            label="Dates précises"
            :density="DENSITY.COMFORTABLE"
            hide-details="auto"
            class="date-input-multiline"
          />
        </section>

        <!-- Tags : seulement ceux présents dans les albums du profil. -->
        <section v-if="tagChips.length" class="filter-section">
          <header class="filter-section__head">
            <span class="filter-section__title"><v-icon :icon="mdiTagOutline" size="16" />Thèmes</span>
            <button v-if="tempVoyageListFilter.tags.length" type="button" class="filter-section__clear" @click="tempVoyageListFilter.tags = []">
              Effacer
            </button>
          </header>
          <div class="filter-chips">
            <PmChip
              v-for="tag in tagChips"
              :key="tag.value"
              size="sm"
              :icon="tag.icon"
              :text="tag.label"
              :active="tempVoyageListFilter.tags.includes(tag.value)"
              @click="toggleTag(tag.value)"
            />
          </div>
        </section>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import PmChip from '@/components/ui-kit/form/PmChip.vue'
import type { IDatePickerProps } from '@/components/ui-kit/customs/base-input-date/components/BaseDatePicker.vue'
import { getInterestByValue } from '@/constants/photographyInterests'
import { buildCountryCodeLookup, getFlagUrl } from '@/helpers/Flag.helper'
import { getAllPays } from '@/services/paysService'
import { dateFormat, parseStrDate } from '@/helpers/Date.helper'
import { matchVoyage } from '@/helpers/VoyageFilter.helper'
import { DENSITY } from '@/interfaces/Density'
import { useFilterVoyagesStore } from '@/stores/filterVoyagesStore'
import { useGlobalStore } from '@/stores/globalStore'
import { mdiCalendarBlankOutline, mdiEarth, mdiTagOutline } from '@mdi/js'
import { storeToRefs } from 'pinia'
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import type { IVoyageFilter } from '../interfaces/IvoyageFilter'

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
  tags?: string[]
}


const props = defineProps<{ username: string }>()

const { voyageListFilter, voyageSearch } = storeToRefs(useFilterVoyagesStore())
const { toggle_sidebar, sidebarPendingChanges, sidebarApplyAction, sidebarShowReset, sidebarResetAction, sidebarApplyLabel, sidebarApplyDisabled } =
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

// Pastilles pays (avec drapeau) et thèmes : uniquement ce qui existe dans les albums du profil.
const countryCodeOf = ref(buildCountryCodeLookup([]))
const countryChips = computed(() =>
  optionsPays.value.map((c) => ({ ...c, code: countryCodeOf.value(c.label) }))
)
const tagChips = computed(() => {
  const present = new Set<string>()
  formattedDataVoyages.value.forEach((v) => (v.tags ?? []).forEach((t) => present.add(t)))
  return Array.from(present)
    .map((value) => getInterestByValue(value) ?? { value, label: value, icon: undefined })
    .sort((a, b) => a.label.localeCompare(b.label, 'fr', { sensitivity: 'base' }))
})

const toggleCountry = (value: string) => {
  tempVoyageListFilter.value.country = tempVoyageListFilter.value.country === value ? '' : value
}
const toggleYear = (year: string) => {
  selectedYears.value = selectedYears.value.includes(year)
    ? selectedYears.value.filter((y) => y !== year)
    : [...selectedYears.value, year]
}
const toggleTag = (tag: string) => {
  const tags = tempVoyageListFilter.value.tags
  tempVoyageListFilter.value.tags = tags.includes(tag) ? tags.filter((t) => t !== tag) : [...tags, tag]
}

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
  voyageSearch.value = ''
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
// Nombre d'albums qui resteraient affichés avec le brouillon en cours (mêmes critères que la page,
// recherche et année rapide comprises) : libellé du bouton « Voir N albums » de la feuille mobile.
const resultCount = computed(
  () =>
    formattedDataVoyages.value.filter((v) =>
      matchVoyage(v as Parameters<typeof matchVoyage>[0], {
        filter: tempVoyageListFilter.value,
        search: voyageSearch.value
      })
    ).length
)
watch(
  [resultCount, () => formattedDataVoyages.value.length],
  ([count, total]) => {
    sidebarApplyLabel.value = !total ? null : count ? `Voir ${count} album${count > 1 ? 's' : ''}` : 'Aucun résultat'
    sidebarApplyDisabled.value = !!total && !count
  },
  { immediate: true }
)

watch(hasPendingChanges, (value) => (sidebarPendingChanges.value = value), { immediate: true })
watch(isAppliedFilterActive, (value) => (sidebarShowReset.value = value), { immediate: true })
sidebarApplyAction.value = applyFilters
sidebarResetAction.value = resetAllFilters

onUnmounted(() => {
  sidebarPendingChanges.value = false
  sidebarApplyAction.value = null
  sidebarShowReset.value = false
  sidebarResetAction.value = null
  sidebarApplyLabel.value = null
  sidebarApplyDisabled.value = false
})

onMounted(async () => {
  getAllPays()
    .then((pays) => (countryCodeOf.value = buildCountryCodeLookup(pays)))
    .catch(() => {})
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
}

.filter-scroll-area::-webkit-scrollbar {
  display: none;
}

.filter-sections {
  display: flex;
  flex-direction: column;
}

.filter-section {
  padding: 18px 20px;
}

.filter-section + .filter-section {
  border-top: 1px solid rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
}

.filter-section__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 24px;
  margin-bottom: 12px;
}

.filter-section__title {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  color: rgb(var(--v-theme-primaryText));
  font-size: var(--pm-text-xs);
  font-weight: 800;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.filter-section__clear {
  border: 0;
  background: none;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
  font-size: var(--pm-text-xs);
  font-weight: 700;
  text-decoration: underline;
  cursor: pointer;
}

.filter-section__clear:hover {
  color: rgb(var(--v-theme-primaryText));
}

.filter-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.filter-flag {
  border-radius: 2px;
  object-fit: cover;
}
</style>
