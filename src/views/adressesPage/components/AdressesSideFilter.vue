<template>
  <v-row class="d-flex flex-column ma-4 justify-center ga-1">
    <div class="d-flex flex-column align-center mt-5">
      <BaseTypography
        :variant="ITypographyVariant.body1"
        text="Filtrer les adresses"
        class="my-1 ml-1 font-weight-semiBold text-black800"
      />
      <v-icon :icon="mdiArrowDownThin" color="primary" class="mr-3" />
    </div>

    <BaseExpansionPanels class="filter-panel" :open="true" disabled color="primary" border-color="primary" :hide-actions="true">
      <template #expansion-panel-title>
        <div class="d-flex align-center w-100">
          <v-icon :icon="mdiTag" color="black800" />
          <BaseTypography
            :variant="ITypographyVariant.body2"
            text="Type d'adresse"
            class="ml-2 font-weight-semiBold text-black800"
          />
        </div>
      </template>

      <template #expansion-panel-text>
        <div class="d-flex flex-column ga-2">
          <div v-for="group in typeGroups" :key="group.label">
            <div class="d-flex align-center mb-1">
              <v-icon :icon="group.icon" size="15" color="primary" class="mr-1" />
              <BaseTypography
                :text="group.label"
                :variant="ITypographyVariant.caption"
                class="font-weight-bold text-primary text-uppercase"
              />
            </div>
            <BaseInputCheckboxes
              v-for="option in group.types"
              :id="`filter-type-adress-field-${option.label}`"
              :key="`filter-type-adress-field-${option.label}`"
              v-model="tempAdressesFilter.typeOfAdress"
              :label="option.label"
              :value="option.value"
              :icon="option.icon"
              :density="DENSITY.COMPACT"
              color="primary"
              hide-details="auto"
            />
          </div>
        </div>
        <div v-if="tempAdressesFilter.typeOfAdress.length" class="d-flex flex-column justify-center w-100 mt-2">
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

    <BaseExpansionPanels class="filter-panel" :open="true" disabled color="primary" border-color="primary" :hide-actions="true">
      <template #expansion-panel-title>
        <div class="d-flex align-center w-100">
          <v-icon :icon="mdiFileDocumentOutline" color="black800" />
          <BaseTypography
            :variant="ITypographyVariant.body2"
            text="Titre"
            class="ml-2 font-weight-semiBold text-black800"
          />
        </div>
      </template>

      <template #expansion-panel-text>
        <div class="d-flex flex-column mb-2 ga-3">
          <BaseInputAutocomplete
            v-model="tempAdressesFilter.title"
            :items="optionsTitle"
            label="Sélectionner un titre"
            :density="DENSITY.COMFORTABLE"
            hide-details="auto"
            no-data-text="Aucune donnée disponible"
          />
        </div>
        <div v-if="tempAdressesFilter.title?.length" class="d-flex justify-center w-100 mt-2">
          <BaseBtnSecondary
            :prepend-icon="mdiClose"
            text="Supprimer ce filtre"
            density="compact"
            color="transparent"
            class="pa-0 ma-0 text-decoration-underline border-0 shadow-none bg-transparent"
            style="background: transparent; border: none; box-shadow: none; min-width: unset"
            @click="clearTitleFilter()"
          />
        </div>
      </template>
    </BaseExpansionPanels>

    <BaseExpansionPanels class="filter-panel" :open="true" disabled color="primary" border-color="primary" :hide-actions="true">
      <template #expansion-panel-title>
        <div class="d-flex align-center w-100">
          <v-icon :icon="mdiMapMarkerRadius" color="black800" />
          <BaseTypography
            :variant="ITypographyVariant.body2"
            text="Localisation"
            class="ml-2 font-weight-semiBold text-black800"
          />
        </div>
      </template>

      <template #expansion-panel-text>
        <div class="d-flex flex-column mb-2 ga-3">
          <BaseInputAutocomplete
            v-model="tempAdressesFilter.country"
            :items="optionsCountry"
            label="Sélectionner un pays"
            :density="DENSITY.COMFORTABLE"
            hide-details="auto"
            no-data-text="Aucune donnée disponible"
          />
          <BaseInputAutocomplete
            v-model="tempAdressesFilter.city"
            :items="optionsCity"
            label="Sélectionner une ville"
            :density="DENSITY.COMFORTABLE"
            hide-details="auto"
            no-data-text="Aucune donnée disponible"
          />
        </div>
        <div
          v-if="
            tempAdressesFilter.country?.length ||
            tempAdressesFilter.city?.length
          "
          class="d-flex justify-center w-100 mt-2"
        >
          <BaseBtnSecondary
            :prepend-icon="mdiClose"
            text="Supprimer ce filtre"
            density="compact"
            color="transparent"
            class="pa-0 ma-0 text-decoration-underline border-0 shadow-none bg-transparent"
            style="background: transparent; border: none; box-shadow: none; min-width: unset"
            @click="clearAllLocationFilters()"
          />
        </div>
      </template>
    </BaseExpansionPanels>

    <BaseExpansionPanels class="filter-panel" :open="true" disabled color="primary" border-color="primary" :hide-actions="true">
      <template #expansion-panel-title>
        <div class="d-flex align-center w-100">
          <v-icon :icon="mdiStar" color="black800" />
          <BaseTypography
            :variant="ITypographyVariant.body2"
            text="Points forts"
            class="ml-2 font-weight-semiBold text-black800"
          />
        </div>
      </template>

      <template #expansion-panel-text>
        <div class="d-flex flex-column">
          <BaseInputCheckboxes
            v-for="option in optionsPointsForts"
            :id="`filter-points-forts-field-${option.label}`"
            :key="`filter-points-forts-field-${option.label}`"
            v-model="tempAdressesFilter.pointsForts"
            :label="option.label"
            :value="option.value"
            :density="DENSITY.COMPACT"
            color="primary"
            hide-details="auto"
          />
        </div>
        <div v-if="tempAdressesFilter.pointsForts.length" class="d-flex flex-column justify-center w-100 mt-2">
          <BaseDivider class="mb-2" />
          <BaseBtnSecondary
            :prepend-icon="mdiClose"
            text="Supprimer ce filtre"
            density="compact"
            color="transparent"
            class="pa-0 ma-0 text-decoration-underline border-0 shadow-none bg-transparent"
            style="background: transparent; border: none; box-shadow: none; min-width: unset"
            @click="clearPointsFortsFilter()"
          />
        </div>
      </template>
    </BaseExpansionPanels>
  </v-row>
</template>

<script setup lang="ts">
import { DENSITY } from '@/interfaces/Density'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { useFilterAdressesStore } from '@/stores/filterAdressesStore'
import {
  mdiArrowDownThin,
  mdiBed,
  mdiCamera,
  mdiClose,
  mdiCoffee,
  mdiFileDocumentOutline,
  mdiGlassMugVariant,
  mdiMapMarkerRadius,
  mdiShopping,
  mdiSilverwareForkKnife,
  mdiSpa,
  mdiStar,
  mdiTag
} from '@mdi/js'
import { storeToRefs } from 'pinia'
import { computed, onMounted, ref, watch } from 'vue'
import type { IAdresse } from '../interfaces/IAdresse'
import type { IAdressesFilter } from '../interfaces/IAdressesFilter'
import { ADRESSE_TYPE } from '../interfaces/IAdresseType'
import { getAdresseTypeConfig } from '../adresseTypeConfig'
import { POINT_FORT } from '../interfaces/IPointsForts'

const { adressesFilter } = storeToRefs(useFilterAdressesStore())
const { setAdressesFilter } = useFilterAdressesStore()

const emit = defineEmits(['update-filters'])

const defaultAdressesFilter: IAdressesFilter = {
  typeOfAdress: [],
  pointsForts: [],
  title: '',
  locationName: '',
  country: '',
  city: ''
}

const tempAdressesFilter = ref<IAdressesFilter>({ ...defaultAdressesFilter })

interface IProps {
  allAdresses?: IAdresse[]
}

const props = withDefaults(defineProps<IProps>(), {
  allAdresses: () => []
})

const TYPE_GROUPS = [
  {
    label: 'Se restaurer',
    icon: mdiSilverwareForkKnife,
    types: [ADRESSE_TYPE.RESTAURANT, ADRESSE_TYPE.FAST_FOOD, ADRESSE_TYPE.PIZZERIA]
  },
  {
    label: 'Boire un verre',
    icon: mdiGlassMugVariant,
    types: [ADRESSE_TYPE.BAR, ADRESSE_TYPE.BAR_DANSANT, ADRESSE_TYPE.CLUB]
  },
  {
    label: 'Pause gourmande',
    icon: mdiCoffee,
    types: [ADRESSE_TYPE.CAFE, ADRESSE_TYPE.BOULANGERIE, ADRESSE_TYPE.PATISSERIE, ADRESSE_TYPE.GLACIER]
  },
  {
    label: 'Visiter',
    icon: mdiCamera,
    types: [ADRESSE_TYPE.MUSEE, ADRESSE_TYPE.A_VISITER, ADRESSE_TYPE.VILLE, ADRESSE_TYPE.PARC]
  },
  {
    label: 'Se détendre',
    icon: mdiSpa,
    types: [ADRESSE_TYPE.SPA, ADRESSE_TYPE.PLAGE]
  },
  {
    label: 'Dormir',
    icon: mdiBed,
    types: [ADRESSE_TYPE.HOTEL]
  },
  {
    label: 'Shopping',
    icon: mdiShopping,
    types: [ADRESSE_TYPE.MAGASIN]
  }
]

const buildTitleOptions = () => {
  const titles = new Set<string>()
  props.allAdresses.forEach((adresse: IAdresse) => {
    if (adresse.title) {
      titles.add(adresse.title)
    }
  })
  return Array.from(titles)
    .map((title) => ({
      label: title,
      value: title.toUpperCase()
    }))
    .sort((a, b) => a.label.localeCompare(b.label, 'fr'))
}

const buildCountryOptions = () => {
  const countries = new Set<string>()
  props.allAdresses.forEach((adresse: IAdresse) => {
    if (adresse.country) {
      countries.add(adresse.country)
    }
  })
  return Array.from(countries)
    .map((country) => ({
      label: country,
      value: country
    }))
    .sort((a, b) => a.label.localeCompare(b.label, 'fr'))
}

const buildCityOptions = () => {
  const cities: { label: string; value: string; country: string }[] = []
  const seen = new Set<string>()

  props.allAdresses.forEach((adresse: IAdresse) => {
    const cityName = (adresse.city || adresse.locationName)?.trim()
    const country = adresse.country
    if (cityName && country) {
      const cityKey = `${cityName}-${country}`
      if (!seen.has(cityKey)) {
        seen.add(cityKey)
        cities.push({ label: cityName, value: cityName, country })
      }
    }
  })

  return cities.sort((a, b) => a.label.localeCompare(b.label, 'fr'))
}

const buildPointsFortsOptions = () => {
  return Object.values(POINT_FORT)
    .map((point) => ({
      label: point,
      value: point
    }))
    .sort((a, b) => a.label.localeCompare(b.label, 'fr'))
}

const typeGroups = computed(() =>
  TYPE_GROUPS.map((group) => ({
    ...group,
    types: group.types.map((type) => ({
      label: type,
      value: type,
      icon: getAdresseTypeConfig(type).icon
    }))
  }))
)
const optionsTitle = computed(() => buildTitleOptions())
const optionsCountry = computed(() => buildCountryOptions())
const optionsPointsForts = computed(() => buildPointsFortsOptions())

const optionsCity = computed(() => {
  const cities = buildCityOptions()
  return tempAdressesFilter.value.country
    ? cities.filter((city) => city.country === tempAdressesFilter.value.country)
    : cities
})

const clearTypeFilter = () => {
  tempAdressesFilter.value.typeOfAdress = []
}

const clearPointsFortsFilter = () => {
  tempAdressesFilter.value.pointsForts = []
}

const clearTitleFilter = () => {
  tempAdressesFilter.value.title = ''
}

const clearLocationFilter = () => {
  tempAdressesFilter.value.locationName = ''
}

const clearCountryFilter = () => {
  tempAdressesFilter.value.country = ''
  tempAdressesFilter.value.city = '' // Reset city when country is cleared
}

const clearCityFilter = () => {
  tempAdressesFilter.value.city = ''
}

const clearAllLocationFilters = () => {
  clearLocationFilter()
  clearCountryFilter()
  clearCityFilter()
}

onMounted(() => {
  tempAdressesFilter.value = { ...(adressesFilter.value ?? defaultAdressesFilter) }
})

// Valider la ville si elle ne correspond plus au pays sélectionné
watch(
  () => tempAdressesFilter.value.country,
  () => {
    if (tempAdressesFilter.value.country && tempAdressesFilter.value.city) {
      const cityExists = optionsCity.value.some((city) => city.value === tempAdressesFilter.value.city)
      if (!cityExists) {
        tempAdressesFilter.value.city = ''
      }
    }
  }
)

watch(
  () => [
    tempAdressesFilter.value.typeOfAdress,
    tempAdressesFilter.value.pointsForts,
    tempAdressesFilter.value.title,
    tempAdressesFilter.value.locationName,
    tempAdressesFilter.value.country,
    tempAdressesFilter.value.city
  ],
  () => {
    setAdressesFilter(tempAdressesFilter.value)
    emit('update-filters')
  }
)
</script>

<style scoped>
.filter-panel {
  border-width: 3px !important;
  border-color: rgb(var(--v-theme-primary)) !important;
}
</style>
