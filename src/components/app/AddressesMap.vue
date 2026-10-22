<template>
  <div class="addresses-map-container">
    <div
      :id="mapContainerId"
      class="adr-map adr-map--bw"
      :class="{ 'adr-map--dark': isDarkMode }"
      :style="`height: ${props.height}px; width: 100%`"
    ></div>
    <v-btn
      v-if="map"
      :icon="mdiCrosshairsGps"
      size="small"
      variant="elevated"
      color="surface"
      class="addresses-map-recenter"
      title="Recentrer sur les adresses"
      @click="goToOverview()"
    />
  </div>
</template>

<script setup lang="ts">
// Carte d'une liste d'adresses (AddressListDetailPage.vue), même style "à la Airbnb" que la page
// /adresses (AdressesPage.vue) : fond noir et blanc, pastilles icône + nom, regroupement en bulles.
// Pastilles et styles partagés : helpers/AdresseMapPin.helper.ts, adresseMapPins.scss.
import { buildAdresseClusterIcon, buildAdresseIcon } from '@/helpers/AdresseMapPin.helper'
import { useThemeStore } from '@/stores/themeStore'
import type { IAdresse } from '@/views/adressesPage/interfaces/IAdresse'
import { mdiCrosshairsGps } from '@mdi/js'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import 'leaflet.markercluster'
import 'leaflet.markercluster/dist/MarkerCluster.css'
import { storeToRefs } from 'pinia'
import { nextTick, onMounted, onUnmounted, shallowRef, toRef, watch } from 'vue'

interface IProps {
  addresses: IAdresse[]
  hoveredAddressId?: number | null
  height?: number
  // Zoom de la vue d'ensemble réglé par le créateur de la liste (bouton "Enregistrer ce zoom" côté
  // appelant) — remplace le cadrage automatique sur toutes les adresses quand fourni.
  defaultZoom?: number | null
  // Numéro de chaque adresse (ordre de `addresses`) sur sa pastille, repris dans la liste à côté.
  numbered?: boolean
}

const props = withDefaults(defineProps<IProps>(), { height: 420 })
const emit = defineEmits<{ 'marker-click': [id: number] }>()
const { isDarkMode } = storeToRefs(useThemeStore())

const addresses = toRef(props, 'addresses')
// shallowRef + variables non réactives : Vue ne doit pas envelopper les objets Leaflet dans des
// proxys (markercluster compare des instances par identité et casse sinon).
const map = shallowRef<L.Map | null>(null)
let clusterGroup: L.MarkerClusterGroup | null = null
const markers = new Map<number, L.Marker>()
// Doit être unique par instance (même raison que PhotoMap.vue) : deux montages successifs de cette
// carte réutiliseraient sinon le même id de conteneur DOM, Leaflet lève "Map container is already
// initialized." si le précédent n'a pas fini son démontage.
const mapContainerId = `addresses-map-${crypto.randomUUID()}`

const DEFAULT_VIEW = { lat: 46.6, lng: 2.5, zoom: 5 } // France par défaut
// Bien plus rapproché que la vue d'ensemble : au survol d'une adresse dans la liste, on veut la
// voir clairement isolée (et sortie de sa bulle de regroupement), pas juste sa pastille inversée.
const HOVER_ZOOM = 17

const validAddresses = () => addresses.value.filter((a) => a.latitude && a.longitude)
const numberOf = (address: IAdresse) => (props.numbered ? addresses.value.indexOf(address) + 1 : undefined)

// Vue d'ensemble : zoom enregistré par le créateur (centré sur la moyenne des adresses), sinon
// cadrage automatique sur toutes les adresses.
const goToOverview = (animate = true) => {
  if (!map.value) return
  const points = validAddresses()
  if (!points.length) {
    map.value.setView([DEFAULT_VIEW.lat, DEFAULT_VIEW.lng], DEFAULT_VIEW.zoom, { animate })
    return
  }
  if (props.defaultZoom !== null && props.defaultZoom !== undefined) {
    const lat = points.reduce((sum, a) => sum + a.latitude, 0) / points.length
    const lng = points.reduce((sum, a) => sum + a.longitude, 0) / points.length
    map.value.setView([lat, lng], props.defaultZoom, { animate })
    return
  }
  map.value.fitBounds(L.latLngBounds(points.map((a) => L.latLng(a.latitude, a.longitude))), {
    padding: [50, 50],
    maxZoom: 15,
    animate
  })
}

const createMap = async () => {
  await nextTick()
  if (map.value) {
    map.value.remove()
    map.value = null
  }
  markers.clear()

  const instance = L.map(mapContainerId, { zoomControl: false, minZoom: 2 }).setView(
    [DEFAULT_VIEW.lat, DEFAULT_VIEW.lng],
    DEFAULT_VIEW.zoom
  )
  L.control.zoom({ position: 'topright' }).addTo(instance)
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap contributors',
    maxZoom: 19
  }).addTo(instance)

  clusterGroup = L.markerClusterGroup({
    showCoverageOnHover: false,
    maxClusterRadius: 45,
    spiderfyOnMaxZoom: true,
    iconCreateFunction: buildAdresseClusterIcon
  })
  instance.addLayer(clusterGroup)

  const newMarkers = validAddresses().map((address) => {
    const isActive = address.id === props.hoveredAddressId
    const marker = L.marker([address.latitude, address.longitude], {
      icon: buildAdresseIcon(address, isActive, numberOf(address)),
      zIndexOffset: isActive ? 1000 : 0,
      riseOnHover: true
    })
    // Le clic ouvre la sidebar classique d'adresse (côté appelant) plutôt qu'une popup Leaflet.
    marker.on('click', () => emit('marker-click', address.id))
    markers.set(address.id, marker)
    return marker
  })
  clusterGroup.addLayers(newMarkers)

  map.value = instance
  instance.invalidateSize()
  goToOverview(false)
}

const setActive = (id: number | null | undefined, isActive: boolean) => {
  if (id === null || id === undefined) return
  const address = addresses.value.find((a) => a.id === id)
  const marker = markers.get(id)
  if (!address || !marker) return
  marker.setIcon(buildAdresseIcon(address, isActive, numberOf(address)))
  marker.setZIndexOffset(isActive ? 1000 : 0)
}

onMounted(() => {
  createMap()
})

watch(
  () => addresses.value,
  (newVal) => {
    if (newVal) createMap()
  }
)

// Survol d'une ligne dans la liste (pas du marqueur lui-même) : pastille inversée, recentrage et
// fort zoom sur l'adresse, puis retour à la vue d'ensemble à la fin du survol.
watch(
  () => props.hoveredAddressId,
  (newId, oldId) => {
    setActive(oldId, false)
    if (newId !== null && newId !== undefined) {
      setActive(newId, true)
      const address = addresses.value.find((a) => a.id === newId)
      if (address && address.latitude && address.longitude) {
        map.value?.setView([address.latitude, address.longitude], HOVER_ZOOM, { animate: true })
      }
    } else {
      goToOverview()
    }
  }
)

onUnmounted(() => {
  if (map.value) {
    map.value.remove()
    map.value = null
  }
  clusterGroup = null
})

// Permet au parent (propriétaire de la liste) de lire le niveau de zoom actuel — atteint par
// interaction libre (molette, boutons +/-) — pour l'enregistrer comme zoom par défaut de la liste.
defineExpose({
  getCurrentZoom: (): number | null => map.value?.getZoom() ?? null
})
</script>

<style scoped>
.addresses-map-container {
  width: 100%;
  border-radius: 16px;
  overflow: hidden;
  position: relative;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.12);
}

/* Bouton recentrer en haut à droite, zoom Leaflet (restylé dans adresseMapPins.scss) juste dessous
   — même disposition que /adresses. */
.addresses-map-recenter {
  position: absolute;
  top: 12px;
  right: 12px;
  z-index: 1000;
}

.addresses-map-container :deep(.leaflet-top.leaflet-right) {
  top: 52px;
}
</style>
