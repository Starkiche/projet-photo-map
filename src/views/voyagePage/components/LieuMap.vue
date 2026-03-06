<template>
  <div :id="mapId" style="height: 100%; min-height: 400px; width: 100%; border-radius: 4px" />
</template>

<script setup lang="ts">
import L from 'leaflet'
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

  map = L.map(mapId).setView([props.latitude, props.longitude], 12)

  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap contributors',
    maxZoom: 19
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  }).addTo(map as any)

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  L.marker([props.latitude, props.longitude]).addTo(map as any)
})

onUnmounted(() => {
  if (map) {
    map.remove()
    map = null
  }
})
</script>
