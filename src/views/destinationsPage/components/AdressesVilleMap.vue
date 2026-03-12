<template>
  <div class="d-flex flex-column justify-center">
    <BaseDivider class="my-6" />
    <BaseTypography :variant="ITypographyVariant.h3" :text="`Les bonnes adresses à ${lieu.titreAffiche || lieu.nom}`" class="mb-4 text-center" />
    <div v-if="!loading" :id="mapId" class="adresses-ville-map" />
  </div>
</template>

<script setup lang="ts">
import type { ILieu } from '@/interfaces/ILieu'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { loadAddresses } from '@/services/adressesService'
import useModalStore from '@/stores/modalStore'
import { getAdresseTypeConfig } from '@/views/adressesPage/adresseTypeConfig'
import type { IAdresse } from '@/views/adressesPage/interfaces/IAdresse'
import L from 'leaflet'
import { nextTick, onMounted, onUnmounted, ref } from 'vue'
import ModalViewAdresseCard from '../../adressesPage/components/ModalViewAdresseCard.vue'

interface IProps {
  lieu: ILieu
}

const props = defineProps<IProps>()

const mapId = `adresses-ville-map-${props.lieu.nom.replace(/\s+/g, '-')}`
const adresses = ref<IAdresse[]>([])
const loading = ref(true)
let map: L.Map | null = null

const { open } = useModalStore()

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
    const names = [props.lieu.nom, props.lieu.nomNormalise, props.lieu.titreAffiche]
      .filter(Boolean)
      .map((n) => n!.toLowerCase())
    adresses.value = all.filter((a) => {
      const cityMatch = a.city && names.includes(a.city.trim().toLowerCase())
      const locationMatch = a.locationName && names.includes(a.locationName.trim().toLowerCase())
      return cityMatch || locationMatch
    })
  } finally {
    loading.value = false
  }

  await nextTick()

  map = L.map(mapId).setView([props.lieu.latitude, props.lieu.longitude], 13)

  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap contributors',
    maxZoom: 19
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  }).addTo(map as any)

  adresses.value.forEach((adresse) => {
    if (!adresse.latitude || !adresse.longitude || !map) {
      return
    }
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
    marker.on('click', () => open({ component: ModalViewAdresseCard, componentProps: { adresse } }))
  })
})

onUnmounted(() => {
  if (map) {
    map.remove()
    map = null
  }
})
</script>

<style scoped>
.adresses-ville-map {
  width: 100%;
  height: 400px;
  border-radius: 4px;
  border: 3px solid rgb(var(--v-theme-primary));
}
</style>
