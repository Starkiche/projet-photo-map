<template>
  <v-container fluid class="pa-0 mb-5">
    <!-- Affichage d'erreur si le backend n'est pas disponible -->
    <v-alert v-if="error" type="error" class="ma-4" closable>
      <strong>Erreur</strong> - Le backend n'est pas disponible.
      <br />
      <small>{{ error }}</small>
      <br />
      Assurez-vous que le serveur Express tourne avec <code>npm run dev:full</code> ou
      <code>npm run backend:dev</code>
    </v-alert>

    <v-row v-if="!error" class="align-start">
      <v-col cols="2" class="adresses-filters-container"> <AdressesSideFilter :all-adresses="allAdresses" /> </v-col>
      <v-col class="pr-4">
        <v-row>
          <v-col class="pa-3">
            <AdressesActionBar :all-adresses="allAdresses" @update-view="handleViewUpdate($event)" @address-added="reloadList" />
          </v-col>
        </v-row>
        <template v-if="isMap">
          <div class="adresses-map-container">
            <div :key="`map-${isMap}`" id="map" class="adresses-map"></div>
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
          <!-- Pagination -->
          <v-row class="mt-8 mb-4">
            <v-col class="d-flex justify-center">
              <AppPagination />
            </v-col>
          </v-row>
        </template>
      </v-col>
    </v-row>

    <!-- Dialog pour afficher AdressCard -->
    <v-dialog v-model="showAdressDialog" max-width="1500">
      <AdressCard v-if="selectedAdresse" :adresse="selectedAdresse" />
    </v-dialog>
  </v-container>
</template>

<script setup lang="ts">
import { loadAddresses, loadAddressesPaginated } from '@/services/adressesService'
import { useFilterAdressesStore } from '@/stores/filterAdressesStore'
import { useGlobalStore } from '@/stores/globalStore'
import {
  mdiBankOutline,
  mdiBed,
  mdiCamera,
  mdiCoffee,
  mdiCrosshairsGps,
  mdiDanceBallroom,
  mdiFoodCroissant,
  mdiGlassMugVariant,
  mdiHamburger,
  mdiMapMarker,
  mdiShopping,
  mdiSilverwareForkKnife,
  mdiStar
} from '@mdi/js'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { storeToRefs } from 'pinia'
import { onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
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
const globalStore = useGlobalStore()

const route = useRoute()
const router = useRouter()

const displayedAdresses = ref<IAdresse[]>([])
const allAdresses = ref<IAdresse[]>([])
const isMap = ref<boolean>(true)
const selectedAdresse = ref<IAdresse | null>(null)
const showAdressDialog = ref<boolean>(false)
const initialView = ref<{ lat: number; lng: number; zoom: number } | null>(null)
const mapInstance = ref<L.Map | null>(null)
const markers = ref<L.Marker[]>([])
const userMarker = ref<L.Marker | null>(null)
const userPosition = ref<{ lat: number; lng: number } | null>(null)
const error = ref<string | null>(null)

const ITEMS_PER_PAGE = 20

const handleViewUpdate = (viewValue: boolean) => {
  isMap.value = viewValue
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
  const adressesData = await loadAddresses()
  allAdresses.value = adressesData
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
    if (filterCity && adress.city) {
      match = match && adress.city.toUpperCase() === filterCity
    }
    return match
  })
}

const loadPaginatedAddresses = async () => {
  try {
    const currentPage = Number(route.query.page) || 1
    const response = await loadAddressesPaginated(currentPage, ITEMS_PER_PAGE)

    displayedAdresses.value = response.data
    globalStore.pagination_max_page = response.pagination.totalPages
    globalStore.pagination_totalResults = response.pagination.total
    error.value = null
  } catch (err) {
    const errorMsg = err instanceof Error ? err.message : "Une erreur inconnue s'est produite"
    error.value = `Impossible de charger les adresses: ${errorMsg}`
    console.error('Erreur lors du chargement des adresses paginées:', err)
  }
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

const addMarkersToMap = () => {
  if (!mapInstance.value) {
    return
  }

  displayedAdresses.value.forEach((adresse: IAdresse) => {
    if (adresse.latitude && adresse.longitude && mapInstance.value) {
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

      // Au clic sur le marqueur, ouvrir la card
      marker.on('click', () => {
        selectedAdresse.value = adresse
        showAdressDialog.value = true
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
  try {
    // Charger toutes les adresses pour la carte
    const adressesData = await loadAddresses()
    allAdresses.value = adressesData
    error.value = null

    // Charger les adresses paginées pour la grille
    if (!isMap.value) {
      await loadPaginatedAddresses()
    } else {
      displayedAdresses.value = allAdresses.value
    }

    if (isMap.value) {
      initializeMap()
    }
  } catch (err) {
    const errorMsg = err instanceof Error ? err.message : "Une erreur inconnue s'est produite"
    error.value = `Impossible de charger les adresses: ${errorMsg}`
    console.error('Erreur lors du chargement des adresses:', err)
  }
})

watch(isMap, (newVal) => {
  if (newVal) {
    // Bascule vers la carte : afficher toutes les adresses
    displayedAdresses.value = allAdresses.value
    initializeMap()
  } else {
    // Bascule vers la grille : charger les adresses paginées
    loadPaginatedAddresses()
  }
})

watch(
  () => route.query.page,
  () => {
    if (!isMap.value) {
      loadPaginatedAddresses()
    }
  }
)

watch(
  adressesFilter,
  () => {
    if (isMap.value) {
      // Appliquer les filtres à la carte
      updateFilters()
    } else {
      // Recharger la première page avec les filtres
      router.push({ query: { page: '1' } })
    }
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
  height: 90vh;
  overflow-y: auto;
  position: sticky;
  top: 0;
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
</style>
