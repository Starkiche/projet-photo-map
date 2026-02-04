<template>
  <v-form id="voyagesListFilter" @submit.prevent="submitFilterData">
    <AppLayoutFilter :resetFilters="resetFilters" @onSubmit="submitFilterData">
      <template #content>
        <LocamFormContainer>
          <v-row class="d-flex align-center mb-0">
            <v-col class="d-flex align-center gc-2">
              <v-icon :icon="mdiInformationOutline" color="blue500" />
              <BaseTypography
                :variant="ITypographyVariant.body2"
                text="Participants"
                class="font-weight-semiBold text-black300"
              />
            </v-col>
          </v-row>
          <div class="d-flex flex-column mb-2 ga-3">
            <BaseInputCheckboxes
              v-for="option in optionsParticipants"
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
        </LocamFormContainer>

        <LocamFormContainer>
          <v-row class="d-flex align-center mb-0">
            <v-col class="d-flex align-center gc-2">
              <v-icon :icon="mdiInformationOutline" color="blue500" />
              <BaseTypography
                :variant="ITypographyVariant.body2"
                text="Biomes"
                class="font-weight-semiBold text-black300"
              />
            </v-col>
          </v-row>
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
        </LocamFormContainer>

        <LocamFormContainer>
          <v-row class="d-flex align-center mb-0">
            <v-col class="d-flex align-center gc-2">
              <v-icon :icon="mdiInformationOutline" color="blue500" />
              <BaseTypography
                :variant="ITypographyVariant.body2"
                text="Localisation"
                class="font-weight-semiBold text-black300"
              />
            </v-col>
          </v-row>
          <BaseInputAutocomplete
            v-model="tempVoyageListFilter.country"
            :items="optionsPays"
            label="Pays"
            :density="DENSITY.COMPACT"
            hide-details="auto"
            no-data-text="Aucune donnée disponible"
          />
          <BaseInputAutocomplete
            v-model="tempVoyageListFilter.locations"
            :items="optionsVilles"
            label="Lieux"
            id="filter-financing-request-field-userName"
            name="filter-financing-request-field-userName"
            :density="DENSITY.COMPACT"
            hide-details="auto"
            no-data-text="Aucune donnée disponible"
          />
        </LocamFormContainer>

        <LocamFormContainer>
          <v-row class="d-flex align-center mb-0">
            <v-col class="d-flex align-center gc-2">
              <v-icon :icon="mdiTagPlus" color="blue500" />
              <BaseTypography
                :variant="ITypographyVariant.body2"
                text="Dates"
                class="font-weight-semiBold text-black300"
              />
            </v-col>
          </v-row>
          <BaseInputDate
            v-model:selected-dates="selectedFinDates"
            :datepicker="datePickerProps"
            :label="$t('FinancingRequestListView.filter.dateOfCreation')"
            id="filter-financing-request-field-dateOfCreation"
            name="filter-financing-request-field-dateOfCreation"
            :density="DENSITY.COMPACT"
            hide-details="auto"
          />
        </LocamFormContainer>
      </template>
    </AppLayoutFilter>
  </v-form>
</template>

<script setup lang="ts">
import AppLayoutFilter from '@/components/app/AppLayoutFilter.vue'
import LocamFormContainer from '@/components/app/brand/LocamFormContainer.vue'
import type { IDatePickerProps } from '@/components/ui-kit/customs/base-input-date/components/BaseDatePicker.vue'
import { dateFormat, parseStrDate } from '@/helpers/Date.helper'
import { DENSITY } from '@/interfaces/Density'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { useFilterVoyagesStore } from '@/stores/filterVoyagesStore'
import { useGlobalStore } from '@/stores/globalStore'
import { mdiInformationOutline, mdiTagPlus } from '@mdi/js'
import { storeToRefs } from 'pinia'
import { onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import type { IVoyageFilter } from '../composables/useGetDataVoyages'

const route = useRoute()

const { toggle_sidebar } = storeToRefs(useGlobalStore())
const { voyageListFilter } = storeToRefs(useFilterVoyagesStore())
const { setVoyageListFilter, resetVoyageListFilter } = useFilterVoyagesStore()

const defaultVoyageListFilter: IVoyageFilter = {
  country: '',
  locations: '',
  startDate: '',
  endDate: '',
  participants: [],
  biome: []
}

const tempVoyageListFilter = ref<IVoyageFilter>({ ...defaultVoyageListFilter })

const selectedFinDates = ref<Date[]>([])
const isSubmiting = ref(false)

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

const optionsVilles = [
  {
    label: 'Marrakech',
    value: 'MARRAKECH'
  },
  {
    label: 'Turin',
    value: 'Turin'
  },
  {
    label: 'Lyon',
    value: 'LYON'
  },
  {
    label: 'Merzouga',
    value: 'MERZOUGA'
  },
  {
    label: 'Madère',
    value: 'MADERE'
  },
  {
    label: 'Paris',
    value: 'PARIS'
  },
  {
    label: 'Marseille',
    value: 'MARSEILLE'
  }
]

// TODO: A trier par ordre alphabétique
const optionsParticipants = [
  {
    value: '1',
    label: 'Martin'
  },
  {
    value: '2',
    label: 'Louise'
  }
]

const optionsBiome = [
  {
    value: 'MER',
    label: 'Mer'
  },
  {
    value: 'PLAGE',
    label: 'Plage'
  },
  {
    value: 'MONTAGNE',
    label: 'Montagne'
  },
  {
    value: 'DESERT',
    label: 'Désert'
  }
]

const resetFilters = () => {
  tempVoyageListFilter.value = { ...defaultVoyageListFilter }
  console.log('🚀 ~ resetFilters ~ tempVoyageListFilter.value:', tempVoyageListFilter.value)
  selectedFinDates.value = []
  resetVoyageListFilter()
}

const formatDateIfExists = (dates: unknown, index: number): string =>
  Array.isArray(dates) && dates[index] ? dateFormat(dates[index]) : ''

const prepareFilterDates = () => {
  tempVoyageListFilter.value.startDate = formatDateIfExists(selectedFinDates.value, 0)
  tempVoyageListFilter.value.endDate = formatDateIfExists(selectedFinDates.value, 1)
}

const submitFilterData = async () => {
  isSubmiting.value = true
  prepareFilterDates()
  setVoyageListFilter(tempVoyageListFilter.value)
  isSubmiting.value = false
}

onMounted(async () => {})

watch(
  () => toggle_sidebar.value,
  () => {
    if (toggle_sidebar.value || isSubmiting.value) {
      return
    }

    tempVoyageListFilter.value = { ...(voyageListFilter.value ?? defaultVoyageListFilter) }

    const getParsedDateRange = (startKey: string, endKey: string): Date[] =>
      route?.query[startKey] && route?.query[endKey]
        ? [parseStrDate(route.query[startKey] as string), parseStrDate(route.query[endKey] as string)]
        : []

    selectedFinDates.value = getParsedDateRange('startDate', 'endDate')
  }
)
</script>
