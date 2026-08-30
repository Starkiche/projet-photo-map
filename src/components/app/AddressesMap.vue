<template>
  <div class="addresses-map-container">
    <div :id="mapContainerId" :style="`height: ${props.height}px; width: 100%`"></div>
  </div>
</template>

<script setup lang="ts">
import type { IAdresse } from '@/views/adressesPage/interfaces/IAdresse'
import { mdiMapMarker } from '@mdi/js'
import L from 'leaflet'
import { nextTick, onMounted, onUnmounted, ref, toRef, watch } from 'vue'
import { useDisplay } from 'vuetify'

interface IProps {
  addresses: IAdresse[]
  hoveredAddressId?: number | null
  height?: number
  // Zoom de la vue d'ensemble réglé par le créateur de la liste (bouton "Enregistrer ce zoom" côté
  // appelant) — remplace le zoom calculé automatiquement (6 pour plusieurs adresses, 14 pour une
  // seule) quand fourni.
  defaultZoom?: number | null
}

const props = withDefaults(defineProps<IProps>(), { height: 420 })
const emit = defineEmits<{ 'marker-click': [id: number] }>()
const { mobile } = useDisplay()

const addresses = toRef(props, 'addresses')
const map = ref<L.Map | null>(null)
const markers = new Map<number, L.Marker>()
// Doit être unique par instance (même raison que PhotoMap.vue) : deux montages successifs de cette
// carte réutiliseraient sinon le même id de conteneur DOM, Leaflet lève "Map container is already
// initialized." si le précédent n'a pas fini son démontage.
const mapContainerId = ref<string>(`addresses-map-${crypto.randomUUID()}`)
// Vue d'ensemble à laquelle revenir quand le survol d'une adresse de la liste s'arrête.
const overview = ref<{ lat: number; lng: number; zoom: number } | null>(null)

const DEFAULT_COLOR = '#000000'
const RED = '#E53935'
// Bien plus rapproché que le zoom de vue d'ensemble — au survol d'une adresse dans la liste, on
// veut la voir clairement isolée, pas juste son marqueur en rouge au milieu des autres.
const HOVER_ZOOM = 17

const ADDRESS_LABEL_MAX_LENGTH = 15

// Sur mobile, pas de survol possible : le nom doit rester affiché en permanence au-dessus du
// marqueur (tronqué pour ne pas surcharger la carte), contrairement au tooltip au survol utilisé
// sur PC.
function truncateAddressLabel(title: string): string {
  return title.length > ADDRESS_LABEL_MAX_LENGTH ? `${title.slice(0, ADDRESS_LABEL_MAX_LENGTH)}...` : title
}

function buildIcon(color: string): L.DivIcon {
  return L.divIcon({
    html: `<div style="display:flex;align-items:center;justify-content:center;width:24px;height:24px;">
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"
        style="width:24px;height:24px;fill:${color};filter:drop-shadow(0 1px 3px rgba(0,0,0,0.35));">
        <path d="${mdiMapMarker}"></path>
      </svg>
    </div>`,
    iconSize: [24, 24],
    iconAnchor: [12, 24],
    popupAnchor: [0, -24],
    className: ''
  })
}

const createMap = async () => {
  await nextTick()
  if (map.value) {
    map.value.remove()
    map.value = null
  }
  markers.clear()

  const validAddresses = addresses.value.filter((a) => a.latitude && a.longitude)

  if (validAddresses.length === 0) {
    overview.value = { lat: 46.6, lng: 2.5, zoom: 5 } // France par défaut
  } else {
    const avgLat = validAddresses.reduce((sum, a) => sum + a.latitude, 0) / validAddresses.length
    const avgLng = validAddresses.reduce((sum, a) => sum + a.longitude, 0) / validAddresses.length
    const autoZoom = validAddresses.length > 1 ? 6 : 14
    overview.value = { lat: avgLat, lng: avgLng, zoom: props.defaultZoom ?? autoZoom }
  }
  map.value = L.map(mapContainerId.value).setView([overview.value.lat, overview.value.lng], overview.value.zoom)
  map.value.invalidateSize()

  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap contributors',
    maxZoom: 19
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  }).addTo(map.value as any)

  for (const address of validAddresses) {
    const marker = L.marker([address.latitude, address.longitude], {
      icon: buildIcon(address.id === props.hoveredAddressId ? RED : DEFAULT_COLOR)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    }).addTo(map.value as any)
    // Nom de l'adresse : permanent sur mobile (tronqué, pas de survol possible au doigt), au survol
    // direct du marqueur sur PC (texte complet, indépendant du survol d'une ligne dans la liste,
    // géré plus bas).
    if (mobile.value) {
      marker.bindTooltip(truncateAddressLabel(address.title), {
        direction: 'top',
        offset: [0, -22],
        opacity: 0.95,
        permanent: true,
        className: 'address-label-permanent'
      })
    } else {
      marker.bindTooltip(address.title, { direction: 'top', offset: [0, -22], opacity: 0.95 })
    }
    // Le clic ouvre la sidebar classique d'adresse (côté appelant) plutôt qu'une popup Leaflet.
    marker.on('click', () => emit('marker-click', address.id))
    markers.set(address.id, marker)
  }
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

// Survol d'une ligne dans la liste (pas du marqueur lui-même) : recentre et zoome fortement sur
// l'adresse concernée, puis revient à la vue d'ensemble à la fin du survol. Le changement d'icône
// (gris/rouge) cible les deux seuls marqueurs concernés plutôt que de reconstruire toute la carte.
watch(
  () => props.hoveredAddressId,
  (newId, oldId) => {
    if (oldId !== null && oldId !== undefined) markers.get(oldId)?.setIcon(buildIcon(DEFAULT_COLOR))
    if (newId !== null && newId !== undefined) {
      markers.get(newId)?.setIcon(buildIcon(RED))
      const address = addresses.value.find((a) => a.id === newId)
      if (address && address.latitude && address.longitude) {
        map.value?.setView([address.latitude, address.longitude], HOVER_ZOOM, { animate: true })
      }
    } else if (overview.value) {
      map.value?.setView([overview.value.lat, overview.value.lng], overview.value.zoom, { animate: true })
    }
  }
)

onUnmounted(() => {
  if (map.value) {
    map.value.remove()
    map.value = null
  }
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
  border-radius: 4px;
  overflow: hidden;
  position: relative;
}

/* Étiquettes permanentes (mobile) : plus compactes que le tooltip par défaut de Leaflet, pour ne
   pas surcharger la carte quand plusieurs marqueurs sont proches les uns des autres. */
.addresses-map-container :deep(.address-label-permanent) {
  padding: 1px 6px;
  font-size: 11px;
  font-weight: 600;
}
</style>
