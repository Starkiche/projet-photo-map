<template>
  <v-container fluid class="pa-0">
    <v-alert v-if="error" type="error" class="ma-4" closable>
      <strong>Erreur</strong>
      <br />
      <small>{{ error }}</small>
    </v-alert>

    <div v-else class="destinations-map-container d-none d-sm-block">
      <div id="destinations-map" class="destinations-map"></div>
      <v-btn
        v-if="mapInstance"
        :icon="mdiCrosshairsGps"
        size="small"
        variant="text"
        @click="resetView"
        class="reset-btn"
        title="Recentrer la carte"
      />
    </div>
    <div v-if="!error && isAuthenticated" class="d-flex justify-center mt-4">
      <BaseBtnPrimary @click="openAddLieu" text="Ajouter un lieu" />
    </div>
    <DestinationsExplorer
      v-if="!error && lieux.length"
      :lieux="lieux"
      @updated="reloadLieux"
      @pays-located="(lat, lng, zoom) => focusOnPays(lat, lng, zoom)"
      @pays-reset="resetView"
    />
    <v-btn :icon="mdiChevronUp" class="scroll-to-top" color="primary" variant="elevated" @click="scrollToTop()" />
  </v-container>
</template>

<script setup lang="ts">
import type { ILieu } from '@/interfaces/ILieu'
import { getAllLieux } from '@/services/lieuxService'
import { useLoaderStore } from '@/stores/loaderStore'
import useModalStore from '@/stores/modalStore'
import { mdiChevronUp, mdiCrosshairsGps, mdiMapMarker } from '@mdi/js'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { computed, onMounted, ref } from 'vue'
import ModalAddInfoLieu from '../voyagePage/components/ModalAddInfoLieu.vue'
import DestinationsExplorer from './components/DestinationsExplorer.vue'
import { useAuthStore } from '@/stores/authStore'

const { open } = useModalStore()
const { hide } = useLoaderStore()
const authStore = useAuthStore()
const isAuthenticated = computed(() => authStore.isAuthenticated)

const lieux = ref<ILieu[]>([])
const mapInstance = ref<L.Map | null>(null)
const markers = ref<L.Marker[]>([])
const error = ref<string | null>(null)

const DEFAULT_LAT = 46.5
const DEFAULT_LNG = 2.5
const DEFAULT_ZOOM = 3

const openAddLieu = () => {
  open({
    component: ModalAddInfoLieu,
    componentProps: {
      nomLieu: '',
      onAdded: () => {
        lieux.value = []
        initializeMap()
      }
    }
  })
}

const resetView = () => {
  mapInstance.value?.setView([DEFAULT_LAT, DEFAULT_LNG], DEFAULT_ZOOM)
}

const createMarkerIcon = () => {
  return L.divIcon({
    html: `
      <div style="display: flex; align-items: center; justify-content: center; width: 32px; height: 32px;">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"
          style="width: 32px; height: 32px; fill: #1976D2; filter: drop-shadow(0 1px 3px rgba(0,0,0,0.3));">
          <path d="${mdiMapMarker}"></path>
        </svg>
      </div>
    `,
    iconSize: [32, 32],
    iconAnchor: [16, 32],
    popupAnchor: [0, -32],
    className: 'leaflet-custom-icon'
  })
}

const addMarkersToMap = () => {
  if (!mapInstance.value) {
    return
  }

  lieux.value.forEach((lieu) => {
    if (lieu.latitude && lieu.longitude && mapInstance.value) {
      const marker = L.marker([lieu.latitude, lieu.longitude], { icon: createMarkerIcon() }).addTo(
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        mapInstance.value as any
      )
      markers.value.push(marker)

      const displayName = lieu.titreAffiche || lieu.nom
      marker.bindPopup(`
        <div style="text-align: center;">
          <strong>${displayName}</strong>${lieu.pays ? `<br><small>${lieu.pays}</small>` : ''}
        </div>
      `)

      marker.on('mouseover', () => {
        marker.openPopup()
      })
      marker.on('mouseout', () => {
        marker.closePopup()
      })
    }
  })
}

const clearMarkers = () => {
  markers.value.forEach((m) => m.remove())
  markers.value = []
}

const initializeMap = () => {
  if (mapInstance.value) {
    mapInstance.value.remove()
    mapInstance.value = null
  }

  setTimeout(() => {
    mapInstance.value = L.map('destinations-map').setView([DEFAULT_LAT, DEFAULT_LNG], DEFAULT_ZOOM)

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap contributors',
      maxZoom: 19
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    }).addTo(mapInstance.value as any)

    addMarkersToMap()

    mapInstance.value.on('zoomstart', () => {
      clearMarkers()
    })
    mapInstance.value.on('zoomend', () => {
      addMarkersToMap()
    })
  }, 100)
}

const focusOnPays = (lat: number, lng: number, zoom = 5) => {
  if (!mapInstance.value) {
    return
  }
  mapInstance.value.setView([lat, lng], zoom, { animate: true })
  scrollToTop()
}

const scrollToTop = () => {
  const main = document.getElementById('main')
  if (main) {
    main.scrollTo({ top: 0, behavior: 'smooth' })
  }
}

const reloadLieux = async () => {
  lieux.value = await getAllLieux()
}

onMounted(async () => {
  try {
    lieux.value = await getAllLieux()
    initializeMap()
  } catch (err) {
    error.value = err instanceof Error ? err.message : 'Impossible de charger les destinations'
  } finally {
    hide()
  }
})
</script>

<style scoped lang="scss">
.destinations-map-container {
  position: relative;
  max-width: 600px;
  margin: 1rem auto;
}

.destinations-map {
  width: 100%;
  height: 350px;
  border-radius: 4px;
  border: 3px solid rgb(var(--v-theme-primary));
}

.reset-btn {
  position: absolute;
  top: 8px;
  right: 8px;
  z-index: 1000;
}

.scroll-to-top {
  position: fixed !important;
  bottom: 30px !important;
  right: 30px !important;
  z-index: 1000 !important;
}
</style>
