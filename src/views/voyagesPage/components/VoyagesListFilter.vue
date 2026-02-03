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
                :text="$t('FinancingRequestListView.filter.titleGroupPartner')"
                class="font-weight-semiBold text-black300"
              />
            </v-col>
          </v-row>
          <div class="d-flex align-items-center mb-2 ga-3">
            <BaseInputCheckboxes
              v-for="option in optionsParticipants"
              :id="`filter-financing-dossier-field-${option.label}`"
              :key="`filter-financing-dossier-field-${option.label}`"
              v-model="voyageListFilter.participants"
              :label="option.label"
              :value="option.value"
              :density="DENSITY.COMPACT"
              color="primary"
              hide-details="auto"
            />
            <BaseInputCheckboxes
              v-for="option in optionsBiome"
              :id="`filter-financing-dossier-field-${option.label}`"
              :key="`filter-financing-dossier-field-${option.label}`"
              v-model="voyageListFilter.biome"
              :label="option.label"
              :value="option.value"
              :density="DENSITY.COMPACT"
              color="primary"
              hide-details="auto"
            />
          </div>
          <BaseInputAutocomplete
            v-model="voyageListFilter.country"
            :items="optionsPays"
            label="Pays"
            id="filter-financing-request-field-userName"
            name="filter-financing-request-field-userName"
            :density="DENSITY.COMPACT"
            hide-details="auto"
            no-data-text="Aucune donnée disponible"
          />
          <BaseInputAutocomplete
            v-model="voyageListFilter.locations"
            :items="optionsVilles"
            label="Pays"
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
                :text="$t('FinancingRequestListView.filter.titleGroupRequest')"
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

        <LocamFormContainer class="pb-2">
          <v-row class="d-flex align-center mb-0">
            <v-col class="d-flex align-center gc-2">
              <v-icon :icon="mdiCircleSlice5" color="blue500" />
              <BaseTypography
                :variant="ITypographyVariant.body2"
                :text="$t('FinancingRequestListView.filter.mainTitleStatus')"
                class="font-weight-bold text-black500"
              />
            </v-col>
          </v-row>

          <LocamGroupFilters>
            <template #expansion-panel-title>
              <v-icon :icon="mdiLabelOutline" size="small" />
              <BaseTypography
                :variant="ITypographyVariant.body2"
                class="font-weight-semiBold ml-1"
                :text="$t('FinancingRequestListView.filter.titleStatusRequest')"
              />
            </template>

            <template #expansion-panel-text>
              <BaseInputCheckboxes
                v-for="option in optionStatusRequest"
                v-model="voyageListFilter.status"
                :key="`filter-financing-request-field-${option.label}`"
                :id="`filter-financing-request-field-${option.label}`"
                :value="option.value"
                :label="option.label"
                :density="DENSITY.COMPACT"
                hide-details="auto"
              />
            </template>
          </LocamGroupFilters>

          <BaseDivider />
        </LocamFormContainer>
      </template>
    </AppLayoutFilter>
  </v-form>
</template>

<script setup lang="ts">
import AppLayoutFilter from '@/components/app/AppLayoutFilter.vue'
import LocamFormContainer from '@/components/app/brand/LocamFormContainer.vue'
import LocamGroupFilters from '@/components/app/brand/LocamGroupFilters.vue'
import type { IDatePickerProps } from '@/components/ui-kit/customs/base-input-date/components/BaseDatePicker.vue'
import { dateFormat, parseStrDate } from '@/helpers/Date.helper'
import { removeBlankAttributes } from '@/helpers/Object.helper'
import { parseQueryValue } from '@/helpers/Query.helper'
import { BUSINESS_UNIT } from '@/interfaces/Businessunit'
import { DENSITY } from '@/interfaces/Density'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { STATUS_DFIU } from '@/interfaces/Status'
import RouteName from '@/router/RouteName'
import { useGlobalStore } from '@/stores/globalStore'
import { mdiCircleSlice5, mdiInformationOutline, mdiLabelOutline, mdiTagPlus } from '@mdi/js'
import { storeToRefs } from 'pinia'
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import type { IVoyageFilter } from '../composables/useGetDataVoyages'

const router = useRouter()
const route = useRoute()

const { toggle_sidebar } = storeToRefs(useGlobalStore())

const defaultVoyageListFilter = {
  country: [],
  locations: [],
  startDate: '',
  endDate: '',
  participants: [],
  biome: []
}

const voyageListFilter = ref<IVoyageFilter>(defaultVoyageListFilter)

const selectedFinDates = ref<Date[]>([])
const isSubmiting = ref(false)

const datePickerProps: IDatePickerProps = {
  multiple: 'range',
  max: new Date()
}

const optionsPays = [
  {
    value: 'FRA',
    label: 'France'
  },
  {
    value: 'MAROC',
    label: 'Maroc'
  }
]

const optionsVilles = [
  {
    value: 'RAK',
    label: 'Marrakech'
  },
  {
    value: 'LYS',
    label: 'Lyon'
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
  voyageListFilter.value = { ...defaultVoyageListFilter }
  selectedFinDates.value = []
}

const formatDateIfExists = (dates: unknown, index: number): string =>
  Array.isArray(dates) && dates[index] ? dateFormat(dates[index]) : ''

const prepareFilterDates = () => {
  voyageListFilter.value.startDate = formatDateIfExists(selectedFinDates.value, 0)
  voyageListFilter.value.endDate = formatDateIfExists(selectedFinDates.value, 1)
}

const submitFilterData = async () => {
  isSubmiting.value = true
  prepareFilterDates()
  const params = removeBlankAttributes(voyageListFilter.value)
  const sort = route.query.sort || 'DESC'
  router.push({
    name: RouteName.VOYAGES,
    query: { page: 1, ...params, sort }
  })
  isSubmiting.value = false
}

const parsedQuery = computed(
  (): IVoyageFilter => ({
    typeSearch: 'DEMANDE',
    borrowerName: route?.query?.borrowerName?.toString(),
    siret: route?.query?.siret?.toString(),
    individualRef: route?.query?.individualRef?.toString(),
    caseRef: route?.query?.caseRef?.toString(),
    internalReference: route?.query?.internalReference?.toString(),
    establishment: route?.query?.establishment?.toString(),
    typeOfOutstanding: route?.query?.typeOfOutstanding?.toString(),
    scale: route?.query?.scale?.toString(),
    dateOfCreationStart: route?.query?.dateOfCreationStart?.toString(),
    dateOfCreationEnd: route?.query?.dateOfCreationEnd?.toString(),
    dateOfUpdateStart: route?.query?.dateOfUpdateStart?.toString(),
    dateOfUpdateEnd: route?.query?.dateOfUpdateEnd?.toString(),
    businessUnit: parseQueryValue(route?.query?.businessUnit) as BUSINESS_UNIT[],
    status: parseQueryValue(route?.query?.status) as STATUS_DFIU[]
  })
)

onMounted(async () => {})

watch(
  () => toggle_sidebar.value,
  () => {
    if (toggle_sidebar.value || isSubmiting.value) {
      return
    }

    voyageListFilter.value = { ...parsedQuery.value }

    const getParsedDateRange = (startKey: string, endKey: string): Date[] =>
      route?.query[startKey] && route?.query[endKey]
        ? [parseStrDate(route.query[startKey] as string), parseStrDate(route.query[endKey] as string)]
        : []

    selectedFinDates.value = getParsedDateRange('startDate', 'endDate')
  }
)
</script>
