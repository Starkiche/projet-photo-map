<template>
  <v-row class="d-flex flex-column ma-4 justify-center">
    <div class="d-flex align-center w-100 justify-center mt-5">
      <BaseTypography
        :variant="ITypographyVariant.body1"
        text="Filtrer les voyages "
        class="ml-2 font-weight-semiBold text-black300"
      />
      <v-icon :icon="mdiArrowDownThin" color="blue500" />
    </div>

    <BaseExpansionPanels :open="true" disabled color="white" :hide-actions="true">
      <template #expansion-panel-title>
        <div class="d-flex align-center w-100">
          <v-icon :icon="mdiMapMarkerRadius" color="blue500" />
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
            id="filter-financing-request-field-userName"
            name="filter-financing-request-field-userName"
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

    <BaseExpansionPanels :open="true" disabled color="white" :hide-actions="true">
      <template #expansion-panel-title>
        <div class="d-flex align-center w-100">
          <v-icon :icon="mdiCalendarClock" color="blue500" />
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
            :datepicker="datePickerProps"
            label="Sélectionner des dates"
            id="filter-financing-request-field-dateOfCreation"
            name="filter-financing-request-field-dateOfCreation"
            :density="DENSITY.COMFORTABLE"
            hide-details="auto"
            class="date-input-multiline"
          />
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

    <BaseExpansionPanels :open="true" disabled color="white" :hide-actions="true">
      <template #expansion-panel-title>
        <div class="d-flex align-center w-100">
          <v-icon :icon="mdiAccountGroup" color="blue500" />
          <BaseTypography
            :variant="ITypographyVariant.body2"
            text="Participants"
            class="ml-2 font-weight-semiBold text-black300"
          />
        </div>
      </template>

      <template #expansion-panel-text>
        <div class="d-flex flex-row mb-2 ga-3">
          <div class="d-flex flex-column flex-grow-1" style="gap: 8px">
            <BaseInputCheckboxes
              v-for="option in optionsParticipants.slice(0, Math.ceil(optionsParticipants.length / 2))"
              :id="`filter-financing-dossier-field-${option.label}`"
              :key="`filter-financing-dossier-field-${option.label}`"
              v-model="tempVoyageListFilter.participants"
              :label="option.label"
              :value="option.value"
              :density="DENSITY.COMPACT"
              color="primary"
              hide-details="auto"
            />
          </div>
          <div class="d-flex flex-column flex-grow-1" style="gap: 8px">
            <BaseInputCheckboxes
              v-for="option in optionsParticipants.slice(Math.ceil(optionsParticipants.length / 2))"
              :id="`filter-financing-dossier-field-${option.label}`"
              :key="`filter-financing-dossier-field-${option.label}`"
              v-model="tempVoyageListFilter.participants"
              :label="option.label"
              :value="option.value"
              :density="DENSITY.COMPACT"
              color="primary"
              hide-details="auto"
            />
          </div>
        </div>
        <div v-if="tempVoyageListFilter.participants.length" class="d-flex justify-center w-100 mt-2">
          <BaseBtnSecondary
            :prepend-icon="mdiClose"
            text="Supprimer ce filtre"
            density="compact"
            color="transparent"
            class="pa-0 ma-0 text-decoration-underline border-0 shadow-none bg-transparent"
            style="background: transparent; border: none; box-shadow: none; min-width: unset"
            @click="tempVoyageListFilter.participants = []"
          />
        </div>
      </template>
    </BaseExpansionPanels>

    <BaseExpansionPanels :open="true" disabled color="white" :hide-actions="true">
      <template #expansion-panel-title>
        <div class="d-flex align-center w-100">
          <v-icon :icon="mdiTerrain" color="blue500" />
          <BaseTypography
            :variant="ITypographyVariant.body2"
            text="Biomes"
            class="ml-2 font-weight-semiBold text-black300"
          />
        </div>
      </template>

      <template #expansion-panel-text>
        <div class="d-flex flex-column mb-2 ga-3">
          <BaseInputCheckboxes
            v-for="option in optionsBiome"
            :id="`filter-financing-dossier-field-${option.label}`"
            :key="`filter-financing-dossier-field-${option.label}`"
            v-model="tempVoyageListFilter.biome"
            :label="option.label"
            :value="option.value"
            :density="DENSITY.COMPACT"
            color="primary"
            hide-details="auto"
          />
        </div>
        <div v-if="tempVoyageListFilter.biome.length" class="d-flex justify-center w-100 mt-2">
          <BaseBtnSecondary
            :prepend-icon="mdiClose"
            text="Supprimer ce filtre"
            density="compact"
            color="transparent"
            class="pa-0 ma-0 text-decoration-underline border-0 shadow-none bg-transparent"
            style="background: transparent; border: none; box-shadow: none; min-width: unset"
            @click="tempVoyageListFilter.biome = []"
          />
        </div>
      </template>
    </BaseExpansionPanels>
  </v-row>
</template>

<script setup lang="ts">
import type { IDatePickerProps } from '@/components/ui-kit/customs/base-input-date/components/BaseDatePicker.vue'
import { dateFormat, parseStrDate } from '@/helpers/Date.helper'
import { DENSITY } from '@/interfaces/Density'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { useFilterVoyagesStore } from '@/stores/filterVoyagesStore'
import { mdiClose, mdiTerrain, mdiArrowDownThin, mdiCalendarClock, mdiAccountGroup, mdiMapMarkerRadius } from '@mdi/js'
import { storeToRefs } from 'pinia'
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import type { IVoyageFilter } from '../interfaces/IvoyageFilter'

const route = useRoute()

const { voyageListFilter } = storeToRefs(useFilterVoyagesStore())
const { setVoyageListFilter } = useFilterVoyagesStore()

const emit = defineEmits(['update-filters'])

const defaultVoyageListFilter: IVoyageFilter = {
  country: '',
  location: '',
  startDate: '',
  endDate: '',
  participants: [],
  biome: []
}

const tempVoyageListFilter = ref<IVoyageFilter>({ ...defaultVoyageListFilter })

const selectedFinDates = ref<Date[]>([])

const datePickerProps: IDatePickerProps = {
  multiple: 'range',
  max: new Date()
}

const optionsPays = [
  {
    label: 'France',
    value: 'FRANCE'
  },
  {
    label: 'Maroc',
    value: 'MAROC'
  },
  {
    label: 'Italie',
    value: 'ITALIE'
  },
  {
    label: 'Portugal',
    value: 'PORTUGAL'
  },
  {
    label: 'Grèce',
    value: 'GRECE'
  }
]

const optionsLocation = computed(() => {
  const filtered = tempVoyageListFilter.value.country
    ? locations.filter((location) => location.country === tempVoyageListFilter.value.country)
    : locations
  return filtered.slice().sort((a, b) => a.label.localeCompare(b.label, 'fr'))
})

const locations = [
  {
    label: 'Marrakech',
    value: 'MARRAKECH',
    country: 'MAROC'
  },
  {
    label: 'Turin',
    value: 'TURIN',
    country: 'ITALIE'
  },
  {
    label: 'Syracuse',
    value: 'SYRACUSE',
    country: 'ITALIE'
  },
  {
    label: 'Taormine',
    value: 'TAORMINE',
    country: 'ITALIE'
  },
  {
    label: 'Palerme',
    value: 'PALERME',
    country: 'ITALIE'
  },
  {
    label: 'Sicile',
    value: 'SICILE',
    country: 'ITALIE'
  },
  {
    label: 'Lyon',
    value: 'LYON',
    country: 'FRANCE'
  },
  {
    label: 'Merzouga',
    value: 'MERZOUGA',
    country: 'MAROC'
  },
  {
    label: 'Madère',
    value: 'MADERE',
    country: 'PORTUGAL'
  },
  {
    label: 'Paris',
    value: 'PARIS',
    country: 'FRANCE'
  },
  {
    label: 'Marseille',
    value: 'MARSEILLE',
    country: 'FRANCE'
  }
]

const participants = [
  {
    value: 'MARTIN',
    label: 'Martin'
  },
  {
    value: 'LOUISE',
    label: 'Louise'
  },
  {
    value: 'ANTONIN',
    label: 'Antonin'
  },
  {
    value: 'CLEMENTINE',
    label: 'Clémentine'
  },
  {
    value: 'LAURENT',
    label: 'Laurent'
  },
  {
    value: 'NATHALIE',
    label: 'Nathalie'
  },
  {
    value: 'LEO',
    label: 'Leo'
  },
  {
    value: 'NICOLAS',
    label: 'Nicolas'
  },
  {
    value: 'ANGELINE',
    label: 'Angeline'
  },
  {
    value: 'SOPHIE',
    label: 'Sophie'
  },
  {
    value: 'AUGUSTIN',
    label: 'Augustin'
  }
]

const optionsParticipants = participants.slice().sort((a, b) => a.label.localeCompare(b.label, 'fr'))

const optionsBiome = [
  {
    label: 'Mer',
    value: 'MER'
  },
  {
    label: 'Plage',
    value: 'PLAGE'
  },
  {
    label: 'Montagne',
    value: 'MONTAGNE'
  },
  {
    label: 'Désert',
    value: 'DESERT'
  }
]

const clearLocationFilter = () => {
  tempVoyageListFilter.value.country = ''
  tempVoyageListFilter.value.location = ''
}

const clearDatesFilter = () => {
  tempVoyageListFilter.value.startDate = ''
  tempVoyageListFilter.value.endDate = ''
  selectedFinDates.value = []
}

const formatDateIfExists = (dates: unknown, index: number): string =>
  Array.isArray(dates) && dates[index] ? dateFormat(dates[index]) : ''

const prepareFilterDates = () => {
  tempVoyageListFilter.value.startDate = formatDateIfExists(selectedFinDates.value, 0)
  tempVoyageListFilter.value.endDate = formatDateIfExists(selectedFinDates.value, 1)
}

onMounted(async () => {
  tempVoyageListFilter.value = { ...(voyageListFilter.value ?? defaultVoyageListFilter) }

  const getParsedDateRange = (startKey: string, endKey: string): Date[] =>
    route?.query[startKey] && route?.query[endKey]
      ? [parseStrDate(route.query[startKey] as string), parseStrDate(route.query[endKey] as string)]
      : []

  selectedFinDates.value = getParsedDateRange('startDate', 'endDate')
})

watch(
  () => tempVoyageListFilter.value.country,
  () => {
    if (!optionsLocation.value.some((option) => option.value === tempVoyageListFilter.value.location)) {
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
  () => [
    tempVoyageListFilter.value.country,
    tempVoyageListFilter.value.location,
    tempVoyageListFilter.value.participants,
    tempVoyageListFilter.value.startDate,
    tempVoyageListFilter.value.endDate
    // tempVoyageListFilter.value.biome
  ],
  () => {
    prepareFilterDates()
    setVoyageListFilter(tempVoyageListFilter.value)
    emit('update-filters')
  }
)
</script>
