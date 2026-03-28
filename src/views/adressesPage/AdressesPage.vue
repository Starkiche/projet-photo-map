<template>
  <v-container fluid class="pa-0 mb-5">
    <!-- Affichage d'erreur si le backend n'est pas disponible -->
    <v-alert v-if="error" type="error" class="ma-4" closable>
      <strong>Erreur</strong>
      <br />
      <small>{{ error }}</small>
      <br />
    </v-alert>

    <v-row v-if="!error" class="align-start">
      <!-- Colonne filtres (desktop uniquement) -->
      <v-col v-if="!mobile" cols="3" xl="2" class="adresses-filters-container">
        <AdressesSideFilter :all-adresses="allAdresses" />
      </v-col>

      <v-col :cols="mobile ? 12 : 9" :xl="mobile ? 12 : 10" class="pr-4">
        <v-row>
          <v-col class="pa-3">
            <AdressesActionBar :total-adresses="allAdresses.length" @update-view="handleViewUpdate($event)" />
          </v-col>
        </v-row>
        <template v-if="isMap">
          <div class="adresses-map-container ml-3">
            <div :key="`map-${isMap}`" id="map" class="adresses-map"></div>
            <AdresseCardSidebar :adresse="selectedAdresse" hide-map @close="selectedAdresse = null" />
            <v-btn
              v-if="mapInstance"
              :icon="mdiCrosshairsGps"
              size="small"
              variant="text"
              @click="resetView"
              class="reset-btn"
              title="Recentrer la carte"
            />
            <v-btn
              v-if="mapInstance"
              :icon="mdiMapMarker"
              size="small"
              variant="text"
              @click="locateUser"
              class="locate-btn"
              title="Centrer sur ma position"
            />
          </div>
        </template>
        <template v-else>
          <AdressesGrid :adresses="displayedAdresses" />
          <v-btn :icon="mdiChevronUp" class="scroll-to-top" color="primary" variant="elevated" @click="scrollToTop" />
        </template>
      </v-col>
    </v-row>
  </v-container>
</template>

<script setup lang="ts">
import { useGetAdressesList } from '@/composables/adresses/useGetAdressesList'
import bus from '@/bus/EventBus'
import EventBusName from '@/bus/EventBusName'
import { useFilterAdressesStore } from '@/stores/filterAdressesStore'
import { useGlobalStore } from '@/stores/globalStore'
import { useLoaderStore } from '@/stores/loaderStore'
import { mdiChevronUp, mdiCrosshairsGps, mdiMapMarker } from '@mdi/js'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { storeToRefs } from 'pinia'
import { onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useDisplay } from 'vuetify'
import AdressesActionBar from './components/AdressesActionBar.vue'
import AdressesSideFilter from './components/AdressesSideFilter.vue'
import AdresseCardSidebar from './components/AdresseCardSidebar.vue'
import AdressesGrid from './components/AdressesGrid.vue'
import type { IAdresse } from './interfaces/IAdresse'
import type { IPointsForts } from './interfaces/IPointsForts'
import { getAdresseTypeConfig } from './adresseTypeConfig'
import type { IAdresseType } from './interfaces/IAdresseType'

const { mobile } = useDisplay()
const { adressesFilter } = storeToRefs(useFilterAdressesStore())
const { sidebarProps } = storeToRefs(useGlobalStore())
const loaderStore = useLoaderStore()
const { getAdressesList } = useGetAdressesList()
const route = useRoute()
const router = useRouter()

const displayedAdresses = ref<IAdresse[]>([])
const allAdresses = ref<IAdresse[]>([])
const selectedAdresse = ref<IAdresse | null>(null)
const isMap = ref<boolean>(true)
const initialView = ref<{ lat: number; lng: number; zoom: number } | null>(null)
const mapInstance = ref<L.Map | null>(null)
const markers = ref<L.Marker[]>([])
const userMarker = ref<L.Marker | null>(null)
const userPosition = ref<{ lat: number; lng: number } | null>(null)
const error = ref<string | null>(null)

const handleViewUpdate = (viewValue: boolean) => {
  isMap.value = viewValue
}

const scrollToTop = () => {
  const main = document.getElementById('main')
  if (main) {
    main.scrollTo({ top: 0, behavior: 'smooth' })
  }
}

const resetView = () => {
  if (mapInstance.value && initialView.value) {
    mapInstance.value.setView([initialView.value.lat, initialView.value.lng], initialView.value.zoom)
  }
}

const createUserMarker = (latitude: number, longitude: number) => {
  if (!mapInstance.value) {
    return
  }

  if (userMarker.value) {
    userMarker.value.remove()
  }

  const userIcon = L.divIcon({
    html: `
      <div style="display: flex; align-items: center; justify-content: center; width: 32px; height: 32px;">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"
          style="width: 32px; height: 32px; fill: #FF0000; filter: drop-shadow(0 1px 3px rgba(0,0,0,0.3));">
          <path d="${mdiMapMarker}"></path>
        </svg>
      </div>
    `,
    iconSize: [32, 32],
    iconAnchor: [16, 32],
    popupAnchor: [0, -32],
    className: 'leaflet-user-marker'
  })

  userMarker.value = L.marker([latitude, longitude], { icon: userIcon }).addTo(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    mapInstance.value as any
  )
  userMarker.value.bindPopup('Vous êtes ici')

  // Afficher le popup au hover
  userMarker.value.on('mouseover', () => {
    userMarker.value?.openPopup()
  })
  userMarker.value.on('mouseout', () => {
    userMarker.value?.closePopup()
  })
}

const locateUser = () => {
  if (!navigator.geolocation) {
    alert("La géolocalisation n'est pas supportée par votre navigateur")
    return
  }

  navigator.geolocation.getCurrentPosition(
    (position) => {
      const { latitude, longitude } = position.coords
      userPosition.value = { lat: latitude, lng: longitude }
      if (mapInstance.value) {
        mapInstance.value.setView([latitude, longitude], 16)
        createUserMarker(latitude, longitude)
      }
    },
    (error) => {
      let message = 'Erreur de géolocalisation'
      switch (error.code) {
        case error.PERMISSION_DENIED:
          message = 'Permission de géolocalisation refusée'
          break
        case error.POSITION_UNAVAILABLE:
          message = 'Position non disponible'
          break
        case error.TIMEOUT:
          message = 'Délai dépassé pour obtenir la position'
          break
      }
      alert(message)
    }
  )
}

const reloadList = async () => {
  const adressesData = await getAdressesList()
  allAdresses.value = adressesData
  sidebarProps.value = { allAdresses: allAdresses.value }
  updateFilters()
}

const updateFilters = () => {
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
    if (filterCity) {
      const cityMatch = adress.city && adress.city.trim().toUpperCase() === filterCity
      const locationMatch = adress.locationName && adress.locationName.trim().toUpperCase() === filterCity
      match = match && !!(cityMatch || locationMatch)
    }
    return match
  })
}

const addMarkersToMap = () => {
  if (!mapInstance.value) {
    return
  }

  displayedAdresses.value.forEach((adresse: IAdresse) => {
    if (adresse.latitude && adresse.longitude && mapInstance.value) {
      const typeConfig = getAdresseTypeConfig(adresse?.typeOfAdress[0])

      // Créer une icône personnalisée avec SVG de mdi
      const customIcon = L.divIcon({
        html: `
          <div style="display: flex; align-items: center; justify-content: center; width: 32px; height: 32px;">
            <svg class="leaflet-marker-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"
              style="width: 32px; height: 32px; fill: ${typeConfig.hexColor}; filter: drop-shadow(0 1px 3px rgba(0,0,0,0.3));">
              <path d="${typeConfig.icon}"></path>
            </svg>
          </div>
        `,
        iconSize: [32, 32],
        iconAnchor: [16, 32],
        popupAnchor: [0, -32],
        className: 'leaflet-custom-icon'
      })

      // Créer le marqueur
      const marker = L.marker([adresse.latitude, adresse.longitude], { icon: customIcon }).addTo(
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        mapInstance.value as any
      )
      markers.value.push(marker)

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

      // Au clic sur le marqueur, ouvrir la sidebar
      marker.on('click', () => {
        selectedAdresse.value = adresse
      })
    }
  })
}

const clearMapMarkers = () => {
  markers.value.forEach((marker) => {
    marker.remove()
  })
  markers.value = []
}

const initializeMap = () => {
  if (!displayedAdresses.value.length) {
    return
  }

  // Destroy old map instance
  if (mapInstance.value) {
    mapInstance.value.remove()
    mapInstance.value = null
  }

  // Initialize new map
  setTimeout(() => {
    const defaultLat = 46.2276
    const defaultLng = 2.2137
    const defaultZoom = 6
    mapInstance.value = L.map('map').setView([defaultLat, defaultLng], defaultZoom) // Centré sur la France, zoom 6
    initialView.value = { lat: defaultLat, lng: defaultLng, zoom: defaultZoom }

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap contributors',
      maxZoom: 19
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    }).addTo(mapInstance.value as any)

    // Ajouter les marqueurs
    addMarkersToMap()

    // Faire disparaître les marqueurs lors du zoom/dézoom
    mapInstance.value.on('zoomstart', () => {
      clearMapMarkers()
      if (userMarker.value) {
        userMarker.value.remove()
      }
    })

    // Recréer les marqueurs après le zoom/dézoom
    mapInstance.value.on('zoomend', () => {
      addMarkersToMap()
      if (userPosition.value) {
        createUserMarker(userPosition.value.lat, userPosition.value.lng)
      }
    })
  }, 100)
}

onMounted(async () => {
  // Nettoyer le paramètre page résiduel de l'ancienne pagination URL
  if (route.query.page) {
    const query = { ...route.query }
    delete query.page
    router.replace({ query })
  }

  try {
    await reloadList()
    if (isMap.value) {
      initializeMap()
    }
  } catch (err) {
    const errorMsg = err instanceof Error ? err.message : "Une erreur inconnue s'est produite"
    error.value = `Impossible de charger les adresses: ${errorMsg}`
    console.error('Erreur lors du chargement des adresses:', err)
  } finally {
    loaderStore.hide()
  }
})

bus.on(EventBusName.TRIGGER_RELOAD_ADRESSES, () => {
  reloadList()
})

watch(isMap, (newVal) => {
  if (newVal) {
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
    if (isMap.value && mapInstance.value) {
      clearMapMarkers()
      if (displayedAdresses.value.length) {
        // Délai pour laisser le temps à Leaflet de se rafraîchir
        setTimeout(() => {
          addMarkersToMap()
          mapInstance.value?.invalidateSize()
        }, 50)
      }
    }
  },
  { deep: true }
)
</script>

<style scoped lang="scss">
.adresses-filters-container {
  height: calc(100vh - 4rem);
  overflow-y: auto;
  position: sticky;
  top: 0;
  scrollbar-width: none;

  &::-webkit-scrollbar {
    display: none;
  }
}

.adresses-map-container {
  width: 100%;
  position: relative;
}

.adresses-map {
  width: 100%;
  height: 80vh;
  border-radius: 4px;
  margin-bottom: 1rem;
  border: 2px solid !important;
  box-sizing: border-box;
}

.reset-btn {
  position: absolute;
  top: 8px;
  right: 8px;
  z-index: 1000;
}

.locate-btn {
  position: absolute;
  top: 8px;
  right: 48px;
  z-index: 1000;
}

.scroll-to-top {
  position: fixed !important;
  bottom: 30px !important;
  right: 30px !important;
  z-index: 1000 !important;
}
</style>
