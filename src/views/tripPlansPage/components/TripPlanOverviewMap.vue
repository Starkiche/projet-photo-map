<template>
  <div class="trip-overview">
    <!-- Carte du voyage (vue « Carte », à côté de « Itinéraire ») : en fond, discrètes en gris, les
         adresses conseillées des étapes (clic : fiche + « Ajouter à mon voyage ») ; par-dessus, les
         adresses du voyage en pastilles « à la Airbnb », avec jour, moment et prix au-dessus. Filtre
         jour par jour. -->
    <div class="trip-overview__filters">
      <button type="button" class="trip-overview__chip" :class="{ 'trip-overview__chip--active': dayFilter === null }" @click="dayFilter = null">
        Tout le voyage
      </button>
      <button
        v-for="day in days"
        :key="day"
        type="button"
        class="trip-overview__chip"
        :class="{ 'trip-overview__chip--active': dayFilter === day }"
        @click="dayFilter = day"
      >
        {{ shortDay(day) }}
      </button>
    </div>

    <div class="trip-overview__map-wrap">
      <div :id="mapId" class="trip-overview__map adr-map adr-map--bw" :class="{ 'adr-map--dark': isDarkMode }" :style="{ height: `${mapHeight}px` }" />
      <div class="trip-overview__legend">
        <span><span class="trip-overview__dot trip-overview__dot--mine" /> Mon voyage</span>
        <span><span class="trip-overview__dot" /> Conseillées</span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useThemeStore } from '@/stores/themeStore'
import { getAdresseTypeConfig } from '@/views/adressesPage/adresseTypeConfig'
import type { IAdresseType } from '@/views/adressesPage/interfaces/IAdresseType'
import type { ITripItem, ITripPlace, ITripRecommendedPlace, ITripStay } from '@/views/tripPlansPage/interfaces/ITripPlan'
import { mdiBed } from '@mdi/js'
import { getDaysBetween, parseDashDate } from '@/views/tripPlansPage/tripDays'
import { shortTripPrice } from '@/views/tripPlansPage/tripPrice'
import { getTimeOfDayOption } from '@/views/tripPlansPage/tripTimeOfDay'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { storeToRefs } from 'pinia'
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'

const props = defineProps<{
  items: ITripItem[]
  recommendedByItem: Record<number, ITripRecommendedPlace[]>
  // Hauteur fixe ; sans : la carte remplit l'écran (page sans défilement).
  height?: number
}>()
const emit = defineEmits<{
  'place-click': [place: ITripPlace]
  'recommendation-click': [rec: ITripRecommendedPlace, itemId: number]
}>()

const { isDarkMode } = storeToRefs(useThemeStore())
const mapId = `trip-overview-${crypto.randomUUID()}`
let map: L.Map | null = null

// ─── Filtre jour par jour ─────
const days = computed(() => [...new Set(props.items.flatMap((i) => getDaysBetween(i.startDate, i.endDate)))].sort())
const dayFilter = ref<string | null>(null)
const shortDay = (iso: string) => {
  const date = parseDashDate(iso.split('-').reverse().join('/'))
  if (!date) return iso
  const label = date.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })
  return label.charAt(0).toUpperCase() + label.slice(1)
}

const places = computed(() =>
  props.items
    .flatMap((i) => i.places)
    .filter((p): p is ITripPlace & { latitude: number; longitude: number } => !!p.latitude && !!p.longitude && (!dayFilter.value || p.dayDate === dayFilter.value))
)

// Conseillées pas encore dans le voyage, rattachées à leur étape (pour l'ajout).
const recommendations = computed(() => {
  const added = new Set(props.items.flatMap((i) => i.places.map((p) => p.addressId)).filter(Boolean))
  const seen = new Set<number>()
  const result: { rec: ITripRecommendedPlace; itemId: number }[] = []
  for (const item of props.items) {
    for (const rec of props.recommendedByItem[item.id] ?? []) {
      if (added.has(rec.addressId) || seen.has(rec.addressId) || !rec.latitude || !rec.longitude) continue
      seen.add(rec.addressId)
      result.push({ rec, itemId: item.id })
    }
  }
  return result
})

// Hébergements placés sur la carte (ceux de la nuit choisie avec le filtre jour par jour).
const stays = computed(() =>
  props.items
    .flatMap((i) => i.stays ?? [])
    .filter((s) => s.latitude && s.longitude && (!dayFilter.value || (s.checkInDate <= dayFilter.value && s.checkOutDate > dayFilter.value)))
)

const stayIcon = (stay: ITripStay) => {
  const nights = Math.max(1, Math.round(((parseDashDate(stay.checkOutDate.split('-').reverse().join('/'))?.getTime() ?? 0) - (parseDashDate(stay.checkInDate.split('-').reverse().join('/'))?.getTime() ?? 0)) / 86400000))
  const title = stay.title.length > 16 ? `${stay.title.slice(0, 16)}…` : stay.title
  return L.divIcon({
    html: `<div class="adr-pin trip-pin" style="--pin-color: rgb(var(--v-theme-pmIndigo))">
        <span class="trip-pin__meta">${escapeHtml(`${shortDay(stay.checkInDate)} · ${nights} nuit${nights > 1 ? 's' : ''}`)}</span>
        <span class="adr-pin__icon"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="${mdiBed}"></path></svg></span>
        <span class="adr-pin__label">${escapeHtml(title)}</span>
      </div>`,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
    className: 'adr-pin-wrapper'
  })
}

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

// Au-dessus de la pastille : jour, moment, prix (ce qui est connu).
const metaOf = (place: ITripPlace) =>
  [
    place.dayDate ? shortDay(place.dayDate) : 'À placer',
    getTimeOfDayOption(place.timeOfDay)?.label,
    place.amount ? shortTripPrice(place.amount, place.currency, place.priceMode) : undefined
  ]
    .filter(Boolean)
    .join(' · ')

const placeIcon = (place: ITripPlace) => {
  const config = getAdresseTypeConfig(place.typeOfAdress[0] as IAdresseType | undefined)
  const title = place.title.length > 16 ? `${place.title.slice(0, 16)}…` : place.title
  return L.divIcon({
    html: `<div class="adr-pin trip-pin" style="--pin-color: ${config.hexColor === 'rgb(var(--v-theme-pmBlack))' ? 'rgb(var(--v-theme-pmSlate))' : config.hexColor}">
        <span class="trip-pin__meta">${escapeHtml(metaOf(place))}</span>
        <span class="adr-pin__icon"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="${config.icon}"></path></svg></span>
        <span class="adr-pin__label">${escapeHtml(title)}</span>
      </div>`,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
    className: 'adr-pin-wrapper'
  })
}

// Adresse conseillée : rond gris discret avec l'icône de son type.
const recommendationIcon = (rec: ITripRecommendedPlace) => {
  const config = getAdresseTypeConfig(rec.typeOfAdress[0] as IAdresseType | undefined)
  return L.divIcon({
    html: `<div class="trip-reco-pin"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="${config.icon}"></path></svg></div>`,
    iconSize: [24, 24],
    iconAnchor: [12, 12],
    className: ''
  })
}

const render = async () => {
  await nextTick()
  if (map) {
    map.stop()
    map.remove()
    map = null
  }
  if (!document.getElementById(mapId)) return
  map = L.map(mapId, { zoomControl: false }).setView([46.6, 2.5], 5)
  L.control.zoom({ position: 'topright' }).addTo(map)
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '&copy; OpenStreetMap contributors', maxZoom: 19 }).addTo(map)

  // Conseillées : ronds gris (icône du type), sous les adresses du voyage.
  for (const { rec, itemId } of recommendations.value) {
    L.marker([rec.latitude, rec.longitude], { icon: recommendationIcon(rec) })
      .addTo(map)
      .bindTooltip(escapeHtml(rec.title), { direction: 'top', offset: [0, -12] })
      .on('click', () => emit('recommendation-click', rec, itemId))
  }

  for (const place of places.value) {
    L.marker([place.latitude, place.longitude], { icon: placeIcon(place), riseOnHover: true, zIndexOffset: 1000 })
      .addTo(map)
      .on('click', () => emit('place-click', place))
  }

  // Cadrage : adresses du voyage et conseillées (sur un jour : seulement les adresses du jour).
  // Hébergements : pastille « lit », nuits au-dessus.
  for (const stay of stays.value) {
    L.marker([stay.latitude!, stay.longitude!], { icon: stayIcon(stay), riseOnHover: true, zIndexOffset: 900 }).addTo(map)
  }

  const located = [...places.value, ...stays.value.map((s) => ({ latitude: s.latitude!, longitude: s.longitude! }))]
  const points = dayFilter.value && located.length ? located : [...located, ...recommendations.value.map((r) => r.rec)]
  if (points.length) {
    map.fitBounds(L.latLngBounds(points.map((p) => [p.latitude, p.longitude] as [number, number])), {
      padding: [70, 70],
      maxZoom: 15,
      animate: false
    })
  }
  map.invalidateSize()
}

let renderTimer: ReturnType<typeof setTimeout> | undefined
const scheduleRender = () => {
  if (renderTimer) clearTimeout(renderTimer)
  renderTimer = setTimeout(render, 120)
}

// ─── Hauteur : tout tient à l'écran ─────
// Partie défilante de la page (zone de contenu de l'appli, ou la fenêtre).
const scrollParent = (el: HTMLElement): HTMLElement => {
  for (let node = el.parentElement; node; node = node.parentElement) {
    const { overflowY } = getComputedStyle(node)
    if ((overflowY === 'auto' || overflowY === 'scroll') && node.scrollHeight > node.clientHeight) return node
  }
  return (document.scrollingElement as HTMLElement) ?? document.documentElement
}
const mapHeight = ref(props.height ?? window.innerHeight)
// Grande d'abord, puis réduite de ce qui dépasse (barre du voyage, filtres, pied de page, barre
// de navigation mobile…).
const fitToScreen = async () => {
  if (props.height) {
    mapHeight.value = props.height
    return
  }
  const el = document.getElementById(mapId)
  if (!el) return
  mapHeight.value = window.innerHeight
  await nextTick()
  const container = scrollParent(el)
  container.scrollTop = 0
  const overflow = container.scrollHeight - container.clientHeight
  mapHeight.value = Math.max(260, window.innerHeight - overflow)
}
let resizeTimer: ReturnType<typeof setTimeout> | undefined
const onResize = () => {
  if (resizeTimer) clearTimeout(resizeTimer)
  resizeTimer = setTimeout(() => void fitToScreen(), 150)
}

onMounted(async () => {
  await fitToScreen()
  render()
  window.addEventListener('resize', onResize)
})
watch([places, recommendations, stays], scheduleRender, { deep: true })
watch(mapHeight, scheduleRender)
watch(() => props.height, () => void fitToScreen())
onUnmounted(() => {
  window.removeEventListener('resize', onResize)
  if (resizeTimer) clearTimeout(resizeTimer)
  if (renderTimer) clearTimeout(renderTimer)
  map?.stop()
  map?.remove()
  map = null
})
</script>

<style scoped>
.trip-overview__filters {
  display: flex;
  gap: 6px;
  overflow-x: auto;
  padding-bottom: 10px;
}

.trip-overview__chip {
  flex-shrink: 0;
  padding: 6px 12px;
  border-radius: var(--pm-radius-pill);
  border: 1px solid rgba(var(--v-border-color), 0.2);
  background: rgb(var(--v-theme-surface));
  color: inherit;
  font-size: var(--pm-text-sm);
  font-weight: 700;
  cursor: pointer;
}

.trip-overview__chip--active {
  border-color: rgb(var(--v-theme-primary));
  background: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-pmWhite));
}

.trip-overview__map-wrap {
  position: relative;
  overflow: hidden;
  border-radius: var(--pm-radius-xl);
  box-shadow: var(--pm-shadow-lg);
}

.trip-overview__legend {
  position: absolute;
  left: 12px;
  bottom: 12px;
  z-index: 500;
  display: flex;
  gap: 12px;
  padding: 6px 12px;
  border-radius: var(--pm-radius-pill);
  background: rgba(var(--v-theme-surface), var(--pm-alpha-90));
  box-shadow: var(--pm-shadow-md);
  font-size: var(--pm-text-xs);
  font-weight: 600;
}

.trip-overview__legend > span {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.trip-overview__dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: rgb(var(--v-theme-pmGray));
}

.trip-overview__dot--mine {
  background: rgb(var(--v-theme-primary));
}
</style>
