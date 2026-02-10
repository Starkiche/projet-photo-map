<template>
  <v-row class="d-flex flex-column ma-4 justify-center ga-1">
    <div class="d-flex flex-column align-center mt-5">
      <BaseTypography
        :variant="ITypographyVariant.body1"
        text="Filtrer les voyages / évènements"
        class="my-1 ml-1 font-weight-semiBold text-black300"
      />
      <v-icon :icon="mdiArrowDownThin" color="blue500" class="mr-3" />
    </div>

    <div v-if="isAnyFilterActive" class="d-flex justify-center w-100">
      <BaseBtnSecondary text="Réinitialiser tous les filtres" @click="resetAllFilters()" />
    </div>

    <BaseExpansionPanels :open="true" disabled color="white" :hide-actions="true">
      <template #expansion-panel-title>
        <div class="d-flex align-center w-100">
          <v-icon :icon="mdiTag" color="blue500" />
          <BaseTypography
            :variant="ITypographyVariant.body2"
            text="Type"
            class="ml-2 font-weight-semiBold text-black300"
          />
        </div>
      </template>

      <template #expansion-panel-text>
        <div class="d-flex flex-row justify-space-between">
          <BaseInputCheckboxes
            v-for="option in optionsType"
            :id="`filter-type-field-${option.label}`"
            :key="`filter-type-field-${option.label}`"
            v-model="tempVoyageListFilter.type"
            :label="option.label"
            :value="option.value"
            :density="DENSITY.COMPACT"
            color="primary"
            hide-details="auto"
          />
        </div>
        <div v-if="tempVoyageListFilter.type.length" class="d-flex flex-column justify-center w-100 mt-2">
          <BaseDivider class="mb-2" />
          <BaseBtnSecondary
            :prepend-icon="mdiClose"
            text="Supprimer ce filtre"
            density="compact"
            color="transparent"
            class="pa-0 ma-0 text-decoration-underline border-0 shadow-none bg-transparent"
            style="background: transparent; border: none; box-shadow: none; min-width: unset"
            @click="clearTypeFilter()"
          />
        </div>
      </template>
    </BaseExpansionPanels>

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
        <div class="d-flex flex-column mb-2 ga-3">
          <v-autocomplete
            v-model="tempVoyageListFilter.participants"
            :items="filteredParticipantsOptions"
            item-title="label"
            item-value="value"
            label="Sélectionner des participants"
            multiple
            :density="DENSITY.COMFORTABLE"
            hide-details="auto"
            no-data-text="Aucune donnée disponible"
            :menu-props="{ location: 'top', offset: 10 }"
          >
            <template #selection="{ index }">
              <span v-if="index === 0 && tempVoyageListFilter.participants.length" class="text-body-2">
                {{ getDisplayedParticipants() }}
              </span>
            </template>
          </v-autocomplete>
          <div v-if="tempVoyageListFilter.participants.length" class="d-flex flex-wrap ga-2">
            <v-chip
              v-for="participant in tempVoyageListFilter.participants"
              :key="participant"
              closable
              @click:close="removeParticipant(participant)"
            >
              {{ getParticipantLabel(participant) }}
            </v-chip>
          </div>
        </div>
        <div v-if="tempVoyageListFilter.participants.length" class="d-flex flex-column justify-center w-100 mt-2">
          <BaseDivider class="mb-2" />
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
        <div v-if="tempVoyageListFilter.biome.length" class="d-flex flex-column justify-center w-100 mt-2">
          <BaseDivider class="mb-2" />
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
import {
  mdiClose,
  mdiTerrain,
  mdiArrowDownThin,
  mdiCalendarClock,
  mdiAccountGroup,
  mdiMapMarkerRadius,
  mdiTag
} from '@mdi/js'
import { storeToRefs } from 'pinia'
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import type { IVoyageFilter } from '../interfaces/IvoyageFilter'

interface VoyageData {
  id: number
  type: string
  title: string
  folder: string
  picture: string
  resume: string
  country: string
  locations: string[]
  startDate: string
  endDate: string
  participants: string[]
}

const route = useRoute()

const { voyageListFilter } = storeToRefs(useFilterVoyagesStore())
const { setVoyageListFilter } = useFilterVoyagesStore()

const emit = defineEmits(['update-filters'])

const defaultVoyageListFilter: IVoyageFilter = {
  type: [],
  country: '',
  location: '',
  startDate: '',
  endDate: '',
  participants: [],
  biome: []
}

const tempVoyageListFilter = ref<IVoyageFilter>({ ...defaultVoyageListFilter })

const selectedFinDates = ref<Date[]>([])

const formattedDataVoyages = ref<VoyageData[]>([])

const datePickerProps: IDatePickerProps = {
  multiple: 'range',
  max: new Date()
}

// Fonction pour construire les options à partir de dataVoyages.json
const buildCountryOptions = () => {
  const countries = new Set<string>()
  formattedDataVoyages.value.forEach((voyage: VoyageData) => {
    countries.add(voyage.country)
  })
  return Array.from(countries)
    .map((country) => ({
      label: country,
      value: country.toUpperCase()
    }))
    .sort((a, b) => a.label.localeCompare(b.label, 'fr'))
}

const buildLocationOptions = () => {
  const locations: { label: string; value: string; country: string }[] = []
  const seen = new Set<string>()

  formattedDataVoyages.value.forEach((voyage: VoyageData) => {
    voyage.locations.forEach((location) => {
      if (!seen.has(location)) {
        seen.add(location)
        locations.push({
          label: location,
          value: location.toUpperCase(),
          country: voyage.country.toUpperCase()
        })
      }
    })
  })

  return locations.sort((a, b) => a.label.localeCompare(b.label, 'fr'))
}

const buildParticipantOptions = () => {
  const participants = new Set<string>()
  formattedDataVoyages.value.forEach((voyage: VoyageData) => {
    voyage.participants.forEach((participant) => {
      participants.add(participant)
    })
  })
  return Array.from(participants)
    .map((participant) => ({
      label: participant,
      value: participant.toUpperCase()
    }))
    .sort((a, b) => a.label.localeCompare(b.label, 'fr'))
}

const optionsPays = computed(() => buildCountryOptions())

const locations = computed(() => buildLocationOptions())

const optionsLocation = computed(() => {
  const filtered = tempVoyageListFilter.value.country
    ? locations.value.filter(
        (location) => location.country === (tempVoyageListFilter.value.country || '').toUpperCase()
      )
    : locations.value
  return filtered.sort((a, b) => a.label.localeCompare(b.label, 'fr'))
})

const optionsParticipants = computed(() => buildParticipantOptions())

const filteredParticipantsOptions = computed(() => {
  return optionsParticipants.value.filter((option) => !tempVoyageListFilter.value.participants.includes(option.value))
})

const optionsType = [
  {
    label: 'Voyage',
    value: 'VOYAGE'
  },
  {
    label: 'Évènement',
    value: 'EVENEMENT'
  }
]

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

const clearTypeFilter = () => {
  tempVoyageListFilter.value.type = []
}

const removeParticipant = (participant: string) => {
  tempVoyageListFilter.value.participants = tempVoyageListFilter.value.participants.filter((p) => p !== participant)
}

const getParticipantLabel = (value: string): string => {
  const option = optionsParticipants.value.find((opt) => opt.value === value)
  return option?.label ?? value
}

const getDisplayedParticipants = (): string => {
  if (tempVoyageListFilter.value.participants.length === 0) {
    return ''
  }
  const firstTwo = tempVoyageListFilter.value.participants.slice(0, 2).map(getParticipantLabel)
  const result = firstTwo.join(', ')
  if (tempVoyageListFilter.value.participants.length > 2) {
    return result + ' ...'
  }
  return result
}

const isAnyFilterActive = computed(() => {
  return (
    tempVoyageListFilter.value.type.length > 0 ||
    (tempVoyageListFilter.value.country && tempVoyageListFilter.value.country.length > 0) ||
    (tempVoyageListFilter.value.location && tempVoyageListFilter.value.location.length > 0) ||
    (tempVoyageListFilter.value.startDate && tempVoyageListFilter.value.startDate.length > 0) ||
    (tempVoyageListFilter.value.endDate && tempVoyageListFilter.value.endDate.length > 0) ||
    tempVoyageListFilter.value.participants.length > 0 ||
    tempVoyageListFilter.value.biome.length > 0
  )
})

const resetAllFilters = () => {
  tempVoyageListFilter.value = { ...defaultVoyageListFilter }
  selectedFinDates.value = []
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
  const dataVoyagesResponse = await fetch('/voyages/dataVoyages.json')
  formattedDataVoyages.value = await dataVoyagesResponse.json()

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
  () => [
    tempVoyageListFilter.value.country,
    tempVoyageListFilter.value.location,
    tempVoyageListFilter.value.type,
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
