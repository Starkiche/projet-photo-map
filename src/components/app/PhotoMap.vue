<template>
  <div class="photo-map-container">
    <div :id="mapContainerId" :style="`height: ${props.height}px; width: 100%`"></div>
    <v-btn
      v-if="map"
      :icon="mdiCrosshairsGps"
      size="small"
      variant="text"
      @click="resetView"
      class="reset-btn"
      title="Recentrer la carte"
    />
  </div>
</template>

<script setup lang="ts">
import type { IPhoto } from '@/interfaces/IPhoto'
import { mdiCrosshairsGps, mdiMapMarker } from '@mdi/js'
import L from 'leaflet'
import { nextTick, onMounted, onUnmounted, ref, toRef, watch } from 'vue'
import { useDisplay } from 'vuetify'

interface IProps {
  photos?: IPhoto[]
  disablePopup?: boolean
  height?: number
}

const props = withDefaults(defineProps<IProps>(), {
  folder: '',
  height: 350
})

const { mobile } = useDisplay()
const photos = toRef(props, 'photos')
const map = ref<L.Map | null>(null)
const photosOnMap = ref<IPhoto[]>([])
// Doit être unique par INSTANCE de composant, pas dérivé des données affichées (ex: id de la
// première photo) : deux montages successifs de la même photo/du même album (ex: rouvrir la même
// notif plusieurs fois de suite) réutiliseraient sinon le même id de conteneur DOM. Si le montage
// précédent n'a pas fini son démontage (retire son instance Leaflet) avant que le nouveau essaie
// de s'initialiser sur un id identique, Leaflet lève "Map container is already initialized."
const mapContainerId = ref<string>(`photo-map-${crypto.randomUUID()}`)
const initialView = ref<{ lat: number; lng: number; zoom: number } | null>(null)

let touchStartHandler: ((e: TouchEvent) => void) | null = null
let touchEndHandler: ((e: TouchEvent) => void) | null = null

const resetView = () => {
  if (map.value && initialView.value) {
    map.value.setView([initialView.value.lat, initialView.value.lng], initialView.value.zoom)
  }
}

const createMap = async () => {
  await nextTick()
  // Détruit la carte précédente si elle existe
  if (map.value) {
    map.value.remove()
    map.value = null
  }

  if (!photos.value?.length) {
    return
  }

  photosOnMap.value = photos.value

  if (photos.value.length === 1) {
    const Lat = photosOnMap.value[0]?.latitude ?? 0
    const Lng = photosOnMap.value[0]?.longitude ?? 0

    map.value = L.map(mapContainerId.value).setView([Lat, Lng], 16)
    initialView.value = { lat: Lat, lng: Lng, zoom: 16 }
  } else {
    // Filtrer les photos avec des coordonnées valides (exclure 0/0 et coordonnées manquantes)
    const validPhotos = photosOnMap.value.filter(
      (p) => (p.latitude !== 0 || p.longitude !== 0) && p.latitude && p.longitude
    )

    // Si pas de photos avec coordonnées, utiliser une position par défaut (centre du monde)
    if (validPhotos.length === 0) {
      map.value = L.map(mapContainerId.value).setView([48.8566, 2.3522], 2) // Paris par défaut
      initialView.value = { lat: 48.8566, lng: 2.3522, zoom: 2 }
      return
    }

    // Calculer le centre de la carte (moyenne des coordonnées)
    const avgLat = validPhotos.reduce((sum, p) => sum + p.latitude, 0) / validPhotos.length
    const avgLng = validPhotos.reduce((sum, p) => sum + p.longitude, 0) / validPhotos.length

    // Déterminer le zoom initial: 6 si plusieurs lieux, 12 sinon
    const initialZoom = validPhotos.length > 1 ? 6 : 14
    map.value = L.map(mapContainerId.value).setView([avgLat, avgLng], initialZoom)
    initialView.value = { lat: avgLat, lng: avgLng, zoom: initialZoom }
  }

  map.value.invalidateSize()

  if (mobile.value) {
    map.value.dragging.disable()
    const container = map.value.getContainer()

    touchStartHandler = (e: TouchEvent) => {
      if (e.touches.length >= 2) map.value?.dragging.enable()
    }
    touchEndHandler = (e: TouchEvent) => {
      if (e.touches.length < 2) map.value?.dragging.disable()
    }

    container.addEventListener('touchstart', touchStartHandler, { passive: true })
    container.addEventListener('touchend', touchEndHandler, { passive: true })
  }

  // Fond OpenStreetMap
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap contributors',
    maxZoom: 19
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  }).addTo(map.value as any)

  // Ajouter un marqueur pour chaque photo avec des coordonnées valides
  photosOnMap.value.forEach((photo) => {
    // Ignorer les photos sans coordonnées valides
    if (!photo.latitude || !photo.longitude || (photo.latitude === 0 && photo.longitude === 0)) {
      return
    }

    const icon = L.divIcon({
      html: `<div style="display:flex;align-items:center;justify-content:center;width:24px;height:24px;">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"
          style="width:24px;height:24px;fill:#1976D2;filter:drop-shadow(0 1px 3px rgba(0,0,0,0.35));">
          <path d="${mdiMapMarker}"></path>
        </svg>
      </div>`,
      iconSize: [24, 24],
      iconAnchor: [12, 24],
      popupAnchor: [0, -24],
      className: ''
    })
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const marker = L.marker([photo.latitude, photo.longitude], { icon }).addTo(map.value as any)

    if (!props.disablePopup) {
      marker.bindPopup(`
        <div style="text-align:center; min-width: 200px;">
          <strong>${photo.title}</strong><br/>
          <img src="${photo.url || photo.full}" width="180" style="margin-top: 8px; border-radius: 4px;" />
          <p style="font-size: 12px; margin-top: 8px; color: #666;">
            ${photo.latitude.toFixed(4)}, ${photo.longitude.toFixed(4)}
          </p>
        </div>
      `)
    }
  })
}

onMounted(async () => {
  createMap()
})

watch(
  () => photos.value,
  (newVal) => {
    if (newVal) {
      createMap()
    }
  }
)

onUnmounted(() => {
  if (map.value) {
    const container = map.value.getContainer()
    if (touchStartHandler) container.removeEventListener('touchstart', touchStartHandler)
    if (touchEndHandler) container.removeEventListener('touchend', touchEndHandler)
    map.value.remove()
    map.value = null
  }
})
</script>

<style scoped>
.photo-map-container {
  width: 100%;
  border-radius: 4px;
  overflow: hidden;
  position: relative;
}

.reset-btn {
  position: absolute;
  top: 74px;
  left: 10px;
  z-index: 1000;
}
</style>
