<template>
  <div class="trip-plan-map-container">
    <div :id="mapContainerId" :style="`height: ${props.height}px; width: 100%`"></div>
  </div>
</template>

<script setup lang="ts">
import { getAdresseTypeConfig } from '@/views/adressesPage/adresseTypeConfig'
import type { IAdresseType } from '@/views/adressesPage/interfaces/IAdresseType'
import type { ITripItem } from '@/views/tripPlansPage/interfaces/ITripPlan'
import L from 'leaflet'
import { nextTick, onMounted, onUnmounted, toRef, watch } from 'vue'

interface IProps {
  items: ITripItem[]
  height?: number
  // Mode "Jour par jour" (demande explicite, cf. TripPlanDetailPage.vue) : quand renseigné, ne
  // montre que les lieux de ce jour (YYYY-MM-DD) plutôt que tous les lieux du plan. `null`/absent =
  // mode "Tout", comportement historique.
  dayFilter?: string | null
}

const props = withDefaults(defineProps<IProps>(), { height: 600, dayFilter: null })
const items = toRef(props, 'items')
const dayFilter = toRef(props, 'dayFilter')
const emit = defineEmits<{ 'marker-click': [addressId: number] }>()

let map: L.Map | null = null
// Unique par instance (cf. PhotoMap.vue) : un montage précédent pas encore démonté sur le même id
// ferait planter Leaflet ("Map container is already initialized").
const mapContainerId = `trip-plan-map-${crypto.randomUUID()}`

interface RoutePoint {
  lat: number
  lng: number
  label: string
  note?: string
  // Premier type de la liste (cf. TripPlaceRow.vue) — undefined pour le point de repli d'un bloc
  // sans lieu (pas encore de type connu), retombe alors sur l'icône par défaut.
  type?: string
  // Absent pour un lieu ajouté via la recherche libre (geocode.ts, pas de fiche adresse à afficher)
  // ou pour le point de repli d'un bloc sans lieu — le clic sur ces marqueurs reste alors sans effet
  // (cf. `render` ci-dessous).
  addressId?: number
}

// Un point par lieu réel (adresses des blocs, dans l'ordre) ; un bloc sans lieu retombe sur son
// propre centre (ville recherchée à la création) pour rester visible sur la carte avant d'y avoir
// ajouté quoi que ce soit. Les notes ne portent pas de coordonnées, ignorées ici. En mode "Jour par
// jour" (dayFilter renseigné), seuls les lieux de ce jour sont gardés — le point de repli d'un bloc
// sans lieu n'appartient à aucun jour précis, exclu dans ce mode.
const buildRoutePoints = (): RoutePoint[] => {
  const points: RoutePoint[] = []
  for (const item of items.value) {
    if (item.type !== 'block') continue
    if (item.places.length) {
      for (const place of item.places) {
        if (dayFilter.value && place.dayDate !== dayFilter.value) continue
        points.push({
          lat: place.latitude,
          lng: place.longitude,
          label: place.title,
          note: place.noteText,
          type: place.typeOfAdress[0],
          addressId: place.addressId
        })
      }
    } else if (!dayFilter.value && item.latitude != null && item.longitude != null) {
      points.push({ lat: item.latitude, lng: item.longitude, label: item.title ?? '', note: item.noteText })
    }
  }
  return points
}

// Le nom/la note viennent de saisies utilisateur, injectées dans le HTML du tooltip Leaflet
// (bindTooltip traite une chaîne comme du HTML) — échappé pour éviter qu'une note d'un
// collaborateur n'injecte du HTML/JS dans la page d'un autre.
const escapeHtml = (value: string): string =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const tooltipHtml = (point: RoutePoint): string => {
  const name = `<div style="font-weight:600;">${escapeHtml(point.label)}</div>`
  const note = point.note ? `<div style="font-size:12px;opacity:0.85;max-width:180px;white-space:normal;">${escapeHtml(point.note)}</div>` : ''
  return name + note
}

// Couleur = moment du voyage (vert au début, rouge à la fin, dégradé entre les deux) plutôt que le
// type — demande explicite pour repérer d'un coup d'œil "à quel moment du séjour" correspond un
// point. L'icône, elle, reste celle du type (adresseTypeConfig.ts) : la forme dit CE QUE c'est, la
// couleur dit QUAND. Interpolation en HSL (teinte 130° vert -> 0° rouge) plutôt qu'un lerp RGB
// naïf, qui traverserait un brun/olive terne au milieu au lieu de passer par le jaune/orange.
const sequenceColor = (index: number, total: number): string => {
  if (total <= 1) return 'hsl(130, 70%, 42%)'
  const t = index / (total - 1)
  const hue = 130 - 130 * t
  return `hsl(${hue}, 75%, 45%)`
}

const typeIcon = (type: string | undefined, color: string) => {
  const config = getAdresseTypeConfig(type as IAdresseType | undefined)
  return L.divIcon({
    html: `<div style="display:flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:50%;background:${color};box-shadow:0 1px 3px rgba(0,0,0,0.4);">
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" style="width:16px;height:16px;fill:#fff;">
        <path d="${config.icon}"></path>
      </svg>
    </div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    className: ''
  })
}

const render = async () => {
  await nextTick()
  if (map) {
    map.remove()
    map = null
  }
  const el = document.getElementById(mapContainerId)
  if (!el) return

  const points = buildRoutePoints()
  const center: L.LatLngExpression = points.length ? [points[0]!.lat, points[0]!.lng] : [48.8566, 2.3522]
  map = L.map(mapContainerId).setView(center, points.length ? 12 : 4)

  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap contributors',
    maxZoom: 19
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  }).addTo(map as any)

  if (points.length) {
    points.forEach((point, index) => {
      // Nom + note au survol (`bindTooltip`, pas `bindPopup` : pas besoin de cliquer).
      const marker = L.marker([point.lat, point.lng], { icon: typeIcon(point.type, sequenceColor(index, points.length)) })
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      marker.addTo(map as any)
      marker.bindTooltip(tooltipHtml(point), { direction: 'top', offset: [0, -14] })
      // Cf. AddressesMap.vue (même patron) : seuls les lieux liés à une vraie adresse ont une fiche
      // à afficher, cf. `addressId` sur RoutePoint ci-dessus.
      if (point.addressId) {
        const addressId = point.addressId
        marker.on('click', () => emit('marker-click', addressId))
      }
    })
    const bounds = L.latLngBounds(points.map((p) => [p.lat, p.lng]))
    map.fitBounds(bounds, { padding: [40, 40], maxZoom: 14 })
  }

  map.invalidateSize()
}

// Zoome/centre sur un lieu précis sans reconstruire toute la carte (cf. clic sur une adresse dans
// TripPlanDetailPage.vue) — `flyTo` plutôt que `setView` pour une transition visible, utile pour
// repérer où on atterrit quand plusieurs points sont proches les uns des autres.
const focusOn = (lat: number, lng: number) => {
  map?.flyTo([lat, lng], 17, { duration: 0.6 })
}

defineExpose({ focusOn })

onMounted(render)
watch(items, render, { deep: true })
watch(dayFilter, render)
onUnmounted(() => {
  if (map) {
    map.remove()
    map = null
  }
})
</script>

<style scoped>
.trip-plan-map-container {
  width: 100%;
  border-radius: 16px;
  overflow: hidden;
}
</style>
