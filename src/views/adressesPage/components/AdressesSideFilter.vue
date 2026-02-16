<template>
  <v-row class="d-flex flex-column ma-4 justify-center ga-1">
    <div class="d-flex flex-column align-center mt-5">
      <BaseTypography
        :variant="ITypographyVariant.body1"
        text="Filtrer les adresses"
        class="my-1 ml-1 font-weight-semiBold text-black300"
      />
      <v-icon :icon="mdiArrowDownThin" color="blue500" class="mr-3" />
    </div>

    <BaseExpansionPanels :open="true" disabled color="white" :hide-actions="true">
      <template #expansion-panel-title>
        <div class="d-flex align-center w-100">
          <v-icon :icon="mdiTag" color="blue500" />
          <BaseTypography
            :variant="ITypographyVariant.body2"
            text="Type d'adresse"
            class="ml-2 font-weight-semiBold text-black300"
          />
        </div>
      </template>

      <template #expansion-panel-text>
        <div class="d-flex flex-column">
          <BaseInputCheckboxes
            v-for="option in optionsType"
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

    <BaseExpansionPanels :open="true" disabled color="white" :hide-actions="true">
      <template #expansion-panel-title>
        <div class="d-flex align-center w-100">
          <v-icon :icon="mdiFileDocumentOutline" color="blue500" />
          <BaseTypography
            :variant="ITypographyVariant.body2"
            text="Titre"
            class="ml-2 font-weight-semiBold text-black300"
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
          <BaseInputAutocomplete
            v-model="tempAdressesFilter.locationName"
            :items="optionsLocation"
            label="Sélectionner une localisation"
            :density="DENSITY.COMFORTABLE"
            hide-details="auto"
            no-data-text="Aucune donnée disponible"
          />
        </div>
        <div
          v-if="
            tempAdressesFilter.country?.length ||
            tempAdressesFilter.city?.length ||
            tempAdressesFilter.locationName?.length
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

    <BaseExpansionPanels :open="true" disabled color="white" :hide-actions="true">
      <template #expansion-panel-title>
        <div class="d-flex align-center w-100">
          <v-icon :icon="mdiStar" color="blue500" />
          <BaseTypography
            :variant="ITypographyVariant.body2"
            text="Points forts"
            class="ml-2 font-weight-semiBold text-black300"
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
  mdiBankOutline,
  mdiBed,
  mdiCamera,
  mdiClose,
  mdiCoffee,
  mdiDanceBallroom,
  mdiFileDocumentOutline,
  mdiFoodCroissant,
  mdiGlassMugVariant,
  mdiHamburger,
  mdiMapMarkerRadius,
  mdiShopping,
  mdiSilverwareForkKnife,
  mdiStar,
  mdiTag
} from '@mdi/js'
import { storeToRefs } from 'pinia'
import { computed, onMounted, ref, watch } from 'vue'
import type { IAdresse } from '../interfaces/IAdresse'
import type { IAdressesFilter } from '../interfaces/IAdressesFilter'
import { ADRESSE_TYPE, type IAdresseType } from '../interfaces/IAdresseType'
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
  allAdresses: IAdresse[]
}

const props = defineProps<IProps>()

const mapAdressTypeIcon = (adresseType?: IAdresseType) => {
  switch (adresseType) {
    case ADRESSE_TYPE.BAR:
      return mdiGlassMugVariant
    case ADRESSE_TYPE.CAFE:
      return mdiCoffee
    case ADRESSE_TYPE.MUSEE:
      return mdiBankOutline
    case ADRESSE_TYPE.RESTAURANT:
      return mdiSilverwareForkKnife
    case ADRESSE_TYPE.BAR_DANSANT:
      return mdiDanceBallroom
    case ADRESSE_TYPE.A_VISITER:
      return mdiCamera
    case ADRESSE_TYPE.PATISSERIE:
      return mdiFoodCroissant
    case ADRESSE_TYPE.FAST_FOOD:
      return mdiHamburger
    case ADRESSE_TYPE.MAGASIN:
      return mdiShopping
    case ADRESSE_TYPE.HOTEL:
      return mdiBed
    default:
      return mdiStar
  }
}

const buildTypeOptions = () => {
  return Object.values(ADRESSE_TYPE)
    .map((type) => ({
      label: type,
      value: type,
      icon: mapAdressTypeIcon(type)
    }))
    .sort((a, b) => a.label.localeCompare(b.label, 'fr'))
}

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

const buildLocationOptions = () => {
  const locations = new Set<string>()
  props.allAdresses.forEach((adresse: IAdresse) => {
    if (Array.isArray(adresse.locationName)) {
      adresse.locationName.forEach((location) => locations.add(location))
    }
  })
  return Array.from(locations)
    .map((location) => ({
      label: location,
      value: location.toUpperCase()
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
    if (adresse.city && adresse.country) {
      const cityKey = `${adresse.city}-${adresse.country}`
      if (!seen.has(cityKey)) {
        seen.add(cityKey)
        cities.push({
          label: adresse.city,
          value: adresse.city,
          country: adresse.country
        })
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

const optionsType = computed(() => buildTypeOptions())
const optionsTitle = computed(() => buildTitleOptions())
const optionsLocation = computed(() => buildLocationOptions())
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
