<template>
  <div class="d-flex flex-column justify-center">
    <div v-if="!loading" :id="mapId" class="adresses-pays-map" />
  </div>
  <AdresseCardSidebar :adresse="selectedAdresse" hide-map @close="selectedAdresse = null" />
</template>

<script setup lang="ts">
import type { IPays } from '@/interfaces/IPays'
import { loadAddresses } from '@/services/adressesService'
import { getAdresseTypeConfig } from '@/views/adressesPage/adresseTypeConfig'
import { ADRESSE_TYPE } from '@/views/adressesPage/interfaces/IAdresseType'
import type { IAdresse } from '@/views/adressesPage/interfaces/IAdresse'
import AdresseCardSidebar from '@/views/adressesPage/components/AdresseCardSidebar.vue'
import L from 'leaflet'
import { nextTick, onMounted, onUnmounted, ref } from 'vue'

interface IProps {
  pays: IPays
}

const props = defineProps<IProps>()

const mapId = `adresses-pays-map-${props.pays.nom.replace(/\s+/g, '-')}`
const adresses = ref<IAdresse[]>([])
const loading = ref(true)
const selectedAdresse = ref<IAdresse | null>(null)
let map: L.Map | null = null

const buildMarkerIcon = (adresse: IAdresse) => {
  const typeConfig = getAdresseTypeConfig(adresse.typeOfAdress?.[0])
  return L.divIcon({
    html: `
      <div style="display: flex; align-items: center; justify-content: center; width: 32px; height: 32px;">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"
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
}

onMounted(async () => {
  try {
    const all = await loadAddresses()
    const paysName = props.pays.nom.toLowerCase()
    adresses.value = all.filter((a) => {
      const countryMatch = a.country && a.country.trim().toLowerCase() === paysName
      const hasAVisiter = a.typeOfAdress.includes(ADRESSE_TYPE.A_VISITER)
      const hasVille = a.typeOfAdress.includes(ADRESSE_TYPE.VILLE)
      return countryMatch && (hasAVisiter || hasVille)
    })
  } finally {
    loading.value = false
  }

  await nextTick()

  const center: [number, number] = props.pays.latitude && props.pays.longitude
    ? [props.pays.latitude, props.pays.longitude]
    : [48, 2]

  map = L.map(mapId).setView(center, 6)

  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap contributors',
    maxZoom: 19
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  }).addTo(map as any)

  const withCoords = adresses.value.filter((a) => a.latitude && a.longitude)

  withCoords.forEach((adresse) => {
    if (!map) { return }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const marker = L.marker([adresse.latitude, adresse.longitude], { icon: buildMarkerIcon(adresse) }).addTo(map as any)
    marker.bindPopup(`
      <div style="text-align: center;">
        <strong>${adresse.title}</strong><br>
        <small>${adresse.typeOfAdress.join(', ')}</small>
      </div>
    `)
    marker.on('mouseover', () => marker.openPopup())
    marker.on('mouseout', () => marker.closePopup())
    marker.on('click', () => { selectedAdresse.value = adresse })
  })

  if (withCoords.length > 1) {
    const bounds = L.latLngBounds(withCoords.map((a) => [a.latitude, a.longitude] as [number, number]))
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ;(map as any).fitBounds(bounds, { padding: [40, 40] })
  }
})

onUnmounted(() => {
  if (map) {
    map.remove()
    map = null
  }
})
</script>

<style scoped>
.adresses-pays-map {
  width: 100%;
  height: 400px;
  border-radius: 4px;
  border: 3px solid rgb(var(--v-theme-primary));
}
</style>
