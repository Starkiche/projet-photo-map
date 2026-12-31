<template>
  <div ref="containerRef" class="challenge-map" />
</template>

<script setup lang="ts">
import { addChallengeBaseLayers } from '../challengeBaseLayers'
// Carte du Défi (Leaflet), en plein écran sous les calques de la page de jeu : frontières des pays
// (public/challenge/countries.geojson, cf. backend/scripts/buildChallengeGeo.mjs) par-dessus un
// fond OpenStreetMap en noir et blanc (seul le fond : sélections et réponses restent en couleur).
// - Étape 1 : toucher un pays sélectionne tout son continent.
// - Étape 2 : toucher un pays le sélectionne.
// - Étape 3 : toucher la carte pose le repère.
// Après validation (`reveal`) : bonne réponse en vert, mauvaise en rouge ; étape 3, repère de la
// bonne réponse relié à celui du joueur. `focus` cadre la carte sur le continent / le pays révélé.
import { challengeFocusBox } from '@/helpers/ChallengeMapFocus.helper'
import { buildPhotoMarkerIcon } from '@/helpers/PhotoMapMarker.helper'
import type { ContinentCode, ChallengeStep } from '@/services/challengeService'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { useDisplay, useTheme } from 'vuetify'
import { PALETTE } from '@/assets/styles/palette'

interface CountryProps {
  id: string
  name: string
  continent: ContinentCode | null
}

export interface ChallengeMapSelection {
  continent?: ContinentCode
  countryId?: string
  latitude?: number
  longitude?: number
}

export interface ChallengeMapReveal {
  continent?: ContinentCode
  countryId?: string
  latitude?: number
  longitude?: number
}

const props = defineProps<{
  step: ChallengeStep
  selection: ChallengeMapSelection | null
  reveal: ChallengeMapReveal | null
  // Cadrage : continent (étape 2) ou pays (étape 3) déjà révélés.
  focus: { continent?: ContinentCode; countryId?: string } | null
  // Photo du round : le lieu exact révélé est une vignette de la photo qui pointe dessus (même
  // vignette que la carte de la communauté / le globe).
  photoUrl?: string
}>()

const emit = defineEmits<{ select: [selection: ChallengeMapSelection, label: string] }>()

const { mobile } = useDisplay()
const theme = useTheme()

const containerRef = ref<HTMLElement>()
const map = shallowRef<L.Map>()
let countriesLayer: L.GeoJSON | null = null
let countriesData: GeoJSON.FeatureCollection | null = null
let guessMarker: L.Marker | null = null
let answerMarker: L.Marker | null = null
let answerLine: L.Polyline | null = null

// Frontières chargées une seule fois pour toute la session.
let countriesPromise: Promise<GeoJSON.FeatureCollection> | null = null
const loadCountries = () => {
  countriesPromise ??= fetch('/challenge/countries.geojson').then((r) => r.json())
  return countriesPromise
}

const COLORS = { correct: PALETTE.pmGreen, wrong: PALETTE.pmRed }
// Survol et sélection en noir : bien visibles sur la carte en couleurs.
const SELECTED: L.PathOptions = { fillColor: PALETTE.pmBlack, fillOpacity: 0.55, color: PALETTE.pmWhite, opacity: 1, weight: 1.5 }
const HOVERED: L.PathOptions = { fillColor: PALETTE.pmBlack, fillOpacity: 0.3, color: PALETTE.pmWhite, opacity: 0.9, weight: 1 }
// Zone survolée (continent à l'étape 1, pays à l'étape 2).
const hovered = ref<string | null>(null)
// Zone réellement visible : la question couvre le haut, la barre d'action et la vignette photo le bas.
// (+ ~50 px en haut : la vignette du lieu exact dépasse au-dessus de son point.)
const FIT_PADDING = { paddingTopLeft: [24, 160] as L.PointTuple, paddingBottomRight: [24, 210] as L.PointTuple }
const primary = (): string => {
  const color = theme.current.value.colors.primary
  return typeof color === 'string' ? color : PALETTE.pmForest
}

const featureProps = (feature?: GeoJSON.Feature) => (feature?.properties ?? {}) as CountryProps

const styleFor = (feature?: GeoJSON.Feature): L.PathOptions => {
  const p = featureProps(feature)
  const base: L.PathOptions = { color: PALETTE.pmSlate, weight: 0.7, fillColor: PALETTE.pmGray, fillOpacity: 0.04 }
  const reveal = props.reveal
  const selection = props.selection
  if (props.step === 1) {
    if (reveal?.continent) {
      if (p.continent === reveal.continent) return { ...base, fillColor: COLORS.correct, fillOpacity: 0.45, color: COLORS.correct }
      if (p.continent === selection?.continent) return { ...base, fillColor: COLORS.wrong, fillOpacity: 0.35, color: COLORS.wrong }
      return base
    }
    if (selection?.continent && p.continent === selection.continent) return { ...base, ...SELECTED }
    if (hovered.value && p.continent === hovered.value) return { ...base, ...HOVERED }
  }
  if (props.step === 2) {
    if (reveal?.countryId) {
      if (p.id === reveal.countryId) return { ...base, fillColor: COLORS.correct, fillOpacity: 0.5, color: COLORS.correct, weight: 1.5 }
      if (p.id === selection?.countryId) return { ...base, fillColor: COLORS.wrong, fillOpacity: 0.4, color: COLORS.wrong, weight: 1.5 }
      return base
    }
    if (selection?.countryId && p.id === selection.countryId) return { ...base, ...SELECTED }
    if (hovered.value && p.id === hovered.value) return { ...base, ...HOVERED }
  }
  return base
}

const pinIcon = (color: string) =>
  L.divIcon({
    className: '',
    html: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="34" height="34"
      style="fill:${color};filter:drop-shadow(0 1px 3px rgba(var(--v-theme-pmBlack), var(--pm-alpha-35)))"><path d="M12,2C8.13,2 5,5.13 5,9C5,14.25 12,22 12,22C12,22 19,14.25 19,9C19,5.13 15.87,2 12,2M12,11.5A2.5,2.5 0 0,1 9.5,9A2.5,2.5 0 0,1 12,6.5A2.5,2.5 0 0,1 14.5,9A2.5,2.5 0 0,1 12,11.5Z"/></svg>`,
    iconSize: [34, 34],
    iconAnchor: [17, 34]
  })

const clearMarkers = () => {
  guessMarker?.remove()
  answerMarker?.remove()
  answerLine?.remove()
  guessMarker = answerMarker = answerLine = null
}

// Repères de l'étape 3 : celui du joueur, puis la bonne réponse reliée par un trait.
const renderMarkers = () => {
  const m = map.value
  if (!m) return
  clearMarkers()
  if (props.step !== 3) return
  const s = props.selection
  if (s?.latitude !== undefined && s.longitude !== undefined) {
    // Affiché sur la copie du monde la plus proche de la vue (repère posé au bord de l'écran).
    let guessLng = s.longitude
    const centerLng = m.getCenter().lng
    while (guessLng - centerLng > 180) guessLng -= 360
    while (centerLng - guessLng > 180) guessLng += 360
    guessMarker = L.marker([s.latitude, guessLng], { icon: pinIcon(primary()) }).addTo(m)
  }
  const r = props.reveal
  if (r?.latitude !== undefined && r.longitude !== undefined) {
    // Lieu exact placé sur la copie du monde la plus proche du repère du joueur (la carte se répète
    // d'est en ouest) : le trait reste court au lieu de faire le tour de la Terre.
    let answerLng = r.longitude
    const guessLng = guessMarker?.getLatLng().lng
    if (guessLng !== undefined) {
      while (answerLng - guessLng > 180) answerLng -= 360
      while (guessLng - answerLng > 180) answerLng += 360
    }
    answerMarker = L.marker([r.latitude, answerLng], {
      icon: props.photoUrl ? buildPhotoMarkerIcon(props.photoUrl) : pinIcon(COLORS.correct),
      zIndexOffset: 1000
    }).addTo(m)
    if (guessMarker) {
      answerLine = L.polyline([guessMarker.getLatLng(), answerMarker.getLatLng()], {
        color: PALETTE.pmInk,
        weight: 2,
        dashArray: '6 6'
      }).addTo(m)
      // Les deux repères aux extrémités de la zone visible (entre la question et la barre du bas).
      m.fitBounds(answerLine.getBounds(), { ...FIT_PADDING, maxZoom: 16 })
    } else {
      m.setView(answerMarker.getLatLng(), 8)
    }
  }
}

// Cadre la carte sur le continent ou le pays révélé (le monde entier sinon). Chaque étape zoome d'au
// moins un cran de plus que la précédente, même si une zone très étendue dépasse alors de l'écran.
const applyFocus = () => {
  const m = map.value
  if (!m) return
  const f = props.focus
  if (!f?.countryId && !f?.continent) {
    m.setView([25, 10], m.getMinZoom())
    return
  }
  const box = countriesData && challengeFocusBox(countriesData, f)
  if (!box) return
  const bounds = L.latLngBounds([box[1], box[0]], [box[3], box[2]])
  const topLeft = L.point(FIT_PADDING.paddingTopLeft)
  const bottomRight = L.point(FIT_PADDING.paddingBottomRight)
  const fitZoom = Math.min(m.getBoundsZoom(bounds, false, topLeft.add(bottomRight)), 7)
  const zoom = Math.max(fitZoom, m.getMinZoom() + (f.countryId ? 2 : 1))
  // Centre de la zone placé au milieu de la partie visible (entre la question et la barre du bas).
  const center = m
    .project(bounds.getSouthWest(), zoom)
    .add(m.project(bounds.getNorthEast(), zoom))
    .divideBy(2)
    .add(bottomRight.subtract(topLeft).divideBy(2))
  m.setView(m.unproject(center, zoom), zoom)
}

// Zoom minimal tel que la carte du monde (256 px × 2^zoom de haut) remplisse toute la hauteur : en
// dessous, on verrait du vide au nord et au sud malgré les limites.
const fitMinZoomToHeight = () => {
  const m = map.value
  if (!m) return
  const height = m.getSize().y
  const minZoom = Math.max(1, Math.ceil(Math.log2(Math.max(height, 256) / 256)))
  m.setMinZoom(minZoom)
  if (m.getZoom() < minZoom) m.setZoom(minZoom)
}

const onCountryClick = (feature: GeoJSON.Feature) => {
  if (props.reveal) return
  const p = featureProps(feature)
  if (props.step === 1 && p.continent) emit('select', { continent: p.continent }, p.continent)
  if (props.step === 2) emit('select', { countryId: p.id }, p.name)
}

onMounted(async () => {
  if (!containerRef.value) return
  const m = L.map(containerRef.value, {
    worldCopyJump: true,
    minZoom: 1,
    // Pas de défilement au-delà du nord / du sud de la carte (bord "dur", sans rebond) ; libre
    // d'est en ouest (le monde se répète).
    maxBounds: L.latLngBounds([-85, -540], [85, 540]),
    maxBoundsViscosity: 1,
    zoomControl: false,
    attributionControl: false
  })
  map.value = m
  fitMinZoomToHeight()
  m.on('resize', fitMinZoomToHeight)
  // Zoom (PC) en haut à droite, sous la question ; mentions des fonds de carte tout en bas à droite.
  if (!mobile.value) L.control.zoom({ position: 'topright' }).addTo(m)
  L.control.attribution({ position: 'bottomright', prefix: false }).addTo(m)
  // OpenStreetMap en couleurs (challengeBaseLayers.ts).
  addChallengeBaseLayers(m)
  applyFocus()

  const data = await loadCountries()
  if (!map.value) return
  countriesData = data
  countriesLayer = L.geoJSON(data, {
    style: styleFor,
    onEachFeature: (feature, layer) => {
      layer.on('click', () => onCountryClick(feature))
      // Survol (PC) : la zone qu'un clic choisirait.
      layer.on('mouseover', () => setHovered(feature))
      layer.on('mouseout', () => setHovered(null))
    }
  }).addTo(m)
  // Étape 3 : un appui n'importe où (pays ou mer) pose le repère.
  m.on('click', (e: L.LeafletMouseEvent) => {
    if (props.step !== 3 || props.reveal) return
    // Longitude ramenée entre -180° et 180° même si le repère est posé sur une copie du monde.
    const latlng = e.latlng.wrap()
    emit('select', { latitude: latlng.lat, longitude: latlng.lng }, 'Repère placé')
  })
  applyFocus()
  renderMarkers()
})

const setHovered = (feature: GeoJSON.Feature | null) => {
  const p = feature ? featureProps(feature) : null
  const key = !p || props.reveal ? null : props.step === 1 ? (p.continent ?? null) : props.step === 2 ? (p.id ?? null) : null
  if (key === hovered.value) return
  hovered.value = key
  countriesLayer?.setStyle(styleFor)
}

watch(
  () => [props.step, props.selection, props.reveal],
  () => {
    countriesLayer?.setStyle(styleFor)
    renderMarkers()
  },
  { deep: true }
)
// Cadrage relancé seulement si le continent / pays visé change vraiment : la page recalcule `focus`
// (nouvel objet) à chaque étape jouée — sans cette comparaison, valider l'étape Lieu recadrait
// aussitôt sur tout le pays, par-dessus le zoom sur le repère et le lieu exact.
watch(
  () => `${props.focus?.continent ?? ''}|${props.focus?.countryId ?? ''}`,
  applyFocus
)

onBeforeUnmount(() => {
  map.value?.remove()
  map.value = undefined
})

// La carte peut changer de taille (panneau du bas, rotation) : Leaflet doit recalculer.
defineExpose({ invalidateSize: () => map.value?.invalidateSize() })
</script>

<style scoped>
.challenge-map {
  width: 100%;
  height: 100%;
  background: rgb(var(--v-theme-pmWater));
}

/* Contrôles Leaflet hors des calques (question en haut, barre d'action en bas). */
.challenge-map :deep(.leaflet-top) {
  top: 96px;
}

/* Mentions des fonds de carte : tout en bas, dans le coin, discrètes. */
.challenge-map :deep(.leaflet-bottom) {
  bottom: 0;
}

.challenge-map :deep(.leaflet-control-attribution) {
  margin: 0;
  padding: 1px 6px;
  border-radius: var(--pm-radius-sm) 0 0 0;
  background: rgba(var(--v-theme-pmBlack), var(--pm-alpha-50));
  color: rgba(var(--v-theme-pmWhite), var(--pm-alpha-90));
  font-size: 10px;
}

/* Pays cliquables : curseur main (étapes 1 et 2). */
.challenge-map :deep(.leaflet-interactive) {
  cursor: pointer;
}
</style>
