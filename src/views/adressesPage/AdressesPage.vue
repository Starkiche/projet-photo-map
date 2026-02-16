<template>
  <v-container fluid class="pa-0 mb-5">
    <v-row>
      <v-col cols="2"> <AdressesSideFilter :all-adresses="allAdresses" /> </v-col>
      <v-col class="pr-4">
        <v-row>
          <v-col class="pa-3">
            <AdressesActionBar :all-adresses="allAdresses" @update-view="handleViewUpdate($event)" />
          </v-col>
        </v-row>
        <template v-if="isMap">
          <div :key="`map-${isMap}`" id="map" class="adresses-map"></div>
        </template>
        <template v-else>
          <AdressesGrid :adresses="displayedAdresses" />
        </template>
      </v-col>
    </v-row>

    <!-- Dialog pour afficher AdressCard -->
    <v-dialog v-model="showAdressDialog" max-width="1200">
      <AdressCard v-if="selectedAdresse" :adresse="selectedAdresse" />
    </v-dialog>
  </v-container>
</template>

<script setup lang="ts">
import { loadAdresses } from '@/services/adressesService'
import { useFilterAdressesStore } from '@/stores/filterAdressesStore'
import {
  mdiBankOutline,
  mdiCamera,
  mdiCoffee,
  mdiDanceBallroom,
  mdiFoodCroissant,
  mdiGlassMugVariant,
  mdiSilverwareForkKnife,
  mdiStar
} from '@mdi/js'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { storeToRefs } from 'pinia'
import { onMounted, ref, watch } from 'vue'
import AdressCard from './components/AdressCard.vue'
import AdressesActionBar from './components/AdressesActionBar.vue'
import AdressesGrid from './components/AdressesGrid.vue'
import AdressesSideFilter from './components/AdressesSideFilter.vue'
import type { IAdresse } from './interfaces/IAdresse'
import { ADRESSE_TYPE, type IAdresseType } from './interfaces/IAdresseType'
import type { IPointsForts } from './interfaces/IPointsForts'

// const { mdAndDown } = useDisplay()
// const { lgAndDown } = useDisplay()
const { adressesFilter } = storeToRefs(useFilterAdressesStore())

const displayedAdresses = ref<IAdresse[]>([])
const allAdresses = ref<IAdresse[]>([])
const isMap = ref<boolean>(true)
const selectedAdresse = ref<IAdresse | null>(null)
const showAdressDialog = ref<boolean>(false)
let mapInstance: L.Map | null = null
let markers: L.Marker[] = []

const handleViewUpdate = (viewValue: boolean) => {
  isMap.value = viewValue
}

const reloadList = async () => {
  const adressesData = await loadAdresses()
  allAdresses.value = adressesData
  updateFilters()
}

const updateFilters = async () => {
  const filterTypeOfAdress: IAdresseType[] = adressesFilter.value?.typeOfAdress ?? []
  const filterPointsForts: IPointsForts[] = adressesFilter.value?.pointsForts ?? []
  const filterNameOfAdress = (adressesFilter.value?.title ?? '').toUpperCase()
  const filterLocationName = (adressesFilter.value?.locationName ?? '').toUpperCase()
  const filterCountry = (adressesFilter.value?.country ?? '').toUpperCase()
  const filterCity = (adressesFilter.value?.city ?? '').toUpperCase()

  displayedAdresses.value = allAdresses.value.filter((adress: IAdresse) => {
    let match = true
    if (filterTypeOfAdress.length && Array.isArray(adress.typeOfAdress)) {
      match = match && filterTypeOfAdress.every((filterType: IAdresseType) => adress.typeOfAdress.includes(filterType))
    }
    if (filterPointsForts.length && Array.isArray(adress.pointsForts)) {
      match = match && filterPointsForts.every((filterPoint: IPointsForts) => adress.pointsForts.includes(filterPoint))
    }
    if (filterNameOfAdress && adress.title) {
      match = match && adress.title.toUpperCase() === filterNameOfAdress
    }
    if (filterLocationName && Array.isArray(adress.locationName)) {
      match = match && adress.locationName.toUpperCase() === filterLocationName
    }
    if (filterCountry && adress.country) {
      match = match && adress.country.toUpperCase() === filterCountry
    }
    if (filterCity && adress.city) {
      match = match && adress.city.toUpperCase() === filterCity
    }
    return match
  })

  return displayedAdresses
}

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
    default:
      return mdiStar
  }
}

const addMarkersToMap = () => {
  if (!mapInstance) {
    return
  }

  displayedAdresses.value.forEach((adresse: IAdresse) => {
    if (adresse.latitude && adresse.longitude && mapInstance) {
      // Récupérer l'icône mdi
      const iconPath = mapAdressTypeIcon(adresse?.typeOfAdress[0])

      // Créer une icône personnalisée avec SVG de mdi
      const customIcon = L.divIcon({
        html: `
          <div style="display: flex; align-items: center; justify-content: center; width: 32px; height: 32px;">
            <svg class="leaflet-marker-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"
              style="width: 32px; height: 32px; fill: #304FFE; filter: drop-shadow(0 1px 3px rgba(0,0,0,0.3));">
              <path d="${iconPath}"></path>
            </svg>
          </div>
        `,
        iconSize: [32, 32],
        iconAnchor: [16, 32],
        popupAnchor: [0, -32],
        className: 'leaflet-custom-icon'
      })

      // Créer le marqueur
      const marker = L.marker([adresse.latitude, adresse.longitude], { icon: customIcon }).addTo(mapInstance)
      markers.push(marker)

      // Ajouter un popup avec les infos de l'adresse
      const popupContent = `
        <div style="text-align: center;">
          <strong>${adresse.title}</strong><br>
          <small>${adresse.typeOfAdress.join(', ')}</small>
        </div>
      `
      marker.bindPopup(popupContent)

      // Afficher le popup au hover
      marker.on('mouseover', () => {
        marker.openPopup()
      })
      marker.on('mouseout', () => {
        marker.closePopup()
      })

      // Au clic sur le marqueur, ouvrir la card
      marker.on('click', () => {
        selectedAdresse.value = adresse
        showAdressDialog.value = true
      })
    }
  })
}

const clearMapMarkers = () => {
  markers.forEach((marker) => {
    marker.remove()
  })
  markers = []
}

const initializeMap = () => {
  if (!displayedAdresses.value.length) {
    return
  }

  // Destroy old map instance
  if (mapInstance) {
    mapInstance.remove()
    mapInstance = null
  }

  // Initialize new map
  setTimeout(() => {
    mapInstance = L.map('map').setView([46.2276, 2.2137], 6) // Centré sur la France, zoom 6

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap contributors',
      maxZoom: 19
    }).addTo(mapInstance)

    // Ajouter les marqueurs
    addMarkersToMap()
  }, 100)
}

onMounted(async () => {
  await reloadList()
  if (isMap.value) {
    initializeMap()
  }
})

watch(isMap, (newVal) => {
  if (newVal && displayedAdresses.value.length) {
    initializeMap()
  }
})

watch(
  adressesFilter,
  () => {
    updateFilters()
  },
  { deep: true }
)

watch(
  displayedAdresses,
  () => {
    if (isMap.value && mapInstance) {
      clearMapMarkers()
      if (displayedAdresses.value.length) {
        addMarkersToMap()
      }
    }
  },
  { deep: true }
)
</script>

<style scoped lang="scss">
.adresses-map {
  width: 100%;
  height: 80vh;
  border-radius: 4px;
  margin-bottom: 1rem;
  border: 2px solid !important;
  box-sizing: border-box;
}
</style>
