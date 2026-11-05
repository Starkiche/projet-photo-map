<template>
  <div :id="mapId" style="height: 100%; width: 100%; border-radius: var(--pm-radius-xs)" />
</template>

<script setup lang="ts">
import L from 'leaflet'
import { mdiMapMarker } from '@mdi/js'
import { nextTick, onMounted, onUnmounted } from 'vue'

interface IProps {
  latitude: number
  longitude: number
  nom: string
}

const props = defineProps<IProps>()

const mapId = `lieu-map-${props.nom}`
let map: L.Map | null = null

onMounted(async () => {
  await nextTick()

  map = L.map(mapId).setView([props.latitude, props.longitude], 10)

  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap contributors',
    maxZoom: 19
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  }).addTo(map as any)

  const icon = L.divIcon({
    html: `<div style="display:flex;align-items:center;justify-content:center;width:32px;height:32px;">
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"
        style="width:32px;height:32px;fill:rgb(var(--v-theme-pmMapBlue));filter:drop-shadow(0 1px 3px rgba(var(--v-theme-pmBlack), var(--pm-alpha-35)));">
        <path d="${mdiMapMarker}"></path>
      </svg>
    </div>`,
    iconSize: [32, 32],
    iconAnchor: [16, 32],
    popupAnchor: [0, -32],
    className: ''
  })

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  L.marker([props.latitude, props.longitude], { icon }).addTo(map as any)
})

onUnmounted(() => {
  if (map) {
    map.remove()
    map = null
  }
})
</script>
