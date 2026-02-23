<template>
  <div class="photo-map-container">
    <div :id="mapContainerId" style="height: 350px; width: 600px"></div>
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
import { loadSpecificFolderPhotos } from '@/services/photosService'
import L from 'leaflet'
import { nextTick, onMounted, ref } from 'vue'
import { mdiCrosshairsGps } from '@mdi/js'

interface IProps {
  folder?: string
  photo?: IPhoto
  isSinglePicture?: boolean
  isEvenement?: boolean
}

const props = withDefaults(defineProps<IProps>(), {
  folder: '',
  isSinglePicture: false,
  isEvenement: false
})

const map = ref<L.Map | null>(null)
const photos = ref<IPhoto[]>([])
const mapContainerId = `map-${Math.random().toString(36).substr(2, 9)}`
const initialView = ref<{ lat: number; lng: number; zoom: number } | null>(null)

const resetView = () => {
  if (map.value && initialView.value) {
    map.value.setView([initialView.value.lat, initialView.value.lng], initialView.value.zoom)
  }
}

onMounted(async () => {
  await nextTick()
  if (props.isSinglePicture) {
    if (!props.photo) {
      return
    }

    photos.value = [props.photo]

    const Lat = photos.value[0]?.latitude ?? 0
    const Lng = photos.value[0]?.longitude ?? 0

    map.value = L.map(mapContainerId).setView([Lat, Lng], 16)
    initialView.value = { lat: Lat, lng: Lng, zoom: 16 }
  } else {
    const photosData = await loadSpecificFolderPhotos(props.folder)

    if (!photosData.length) {
      return
    }

    photos.value = photosData

    // Filtrer les photos avec des coordonnées valides (exclure 0/0 et coordonnées manquantes)
    const validPhotos = photos.value.filter((p) => (p.latitude !== 0 || p.longitude !== 0) && p.latitude && p.longitude)

    // Si pas de photos avec coordonnées, utiliser une position par défaut (centre du monde)
    if (validPhotos.length === 0) {
      map.value = L.map(mapContainerId).setView([48.8566, 2.3522], 2) // Paris par défaut
      initialView.value = { lat: 48.8566, lng: 2.3522, zoom: 2 }
      return
    }

    // Calculer le centre de la carte (moyenne des coordonnées)
    const avgLat = validPhotos.reduce((sum, p) => sum + p.latitude, 0) / validPhotos.length
    const avgLng = validPhotos.reduce((sum, p) => sum + p.longitude, 0) / validPhotos.length

    // Déterminer le zoom initial: 6 si plusieurs lieux, 12 sinon
    const initialZoom = validPhotos.length > 1 && !props.isEvenement ? 6 : 14

    // Créer la carte
    map.value = L.map(mapContainerId).setView([avgLat, avgLng], initialZoom)
    initialView.value = { lat: avgLat, lng: avgLng, zoom: initialZoom }
  }

  // Fond OpenStreetMap
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap contributors',
    maxZoom: 19
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  }).addTo(map.value as any)

  // Ajouter un marqueur pour chaque photo avec des coordonnées valides
  photos.value.forEach((photo) => {
    // Ignorer les photos sans coordonnées valides
    if (!photo.latitude || !photo.longitude || (photo.latitude === 0 && photo.longitude === 0)) {
      return
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const marker = L.marker([photo.latitude, photo.longitude]).addTo(map.value as any)

    marker.bindPopup(`
      <div style="text-align:center; min-width: 200px;">
        <strong>${photo.title}</strong><br/>
        <img src="${photo.full}" width="180" style="margin-top: 8px; border-radius: 4px;" />
        <p style="font-size: 12px; margin-top: 8px; color: #666;">
          ${photo.latitude.toFixed(4)}, ${photo.longitude.toFixed(4)}
        </p>
      </div>
    `)
  })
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
  top: 8px;
  right: 8px;
  z-index: 1000;
}
</style>
