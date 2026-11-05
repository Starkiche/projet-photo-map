<template>
  <div class="results-map-wrapper">
    <div ref="containerRef" class="results-map" />
    <!-- Après un zoom sur une photo : retour à la vue d'ensemble des 5 photos. -->
    <button v-if="isZoomed" type="button" class="results-map__overview" @click="fitAll()">
      <v-icon :icon="mdiArrowExpandAll" size="16" />
      Tout voir
    </button>
  </div>
</template>

<script setup lang="ts">
import { addChallengeBaseLayers } from '../challengeBaseLayers'
// Carte récapitulative d'une partie du Défi (onglet "Mon score") : pour chaque photo, le lieu exact
// (vignette de la photo qui pointe dessus) et le repère posé par le joueur (pastille numérotée),
// reliés par un pointillé avec la distance au milieu. Un appui sur une vignette (ou sur le repère)
// zoome sur cette photo : vignette et repère aux deux bords de la carte.
import { buildPhotoMarkerIcon } from '@/helpers/PhotoMapMarker.helper'
import { challengeService, type ChallengeResultsRound } from '@/services/challengeService'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { mdiArrowExpandAll } from '@mdi/js'
import { onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { useTheme } from 'vuetify'
import { PALETTE } from '@/assets/styles/palette'

const props = defineProps<{ rounds: ChallengeResultsRound[] }>()

const theme = useTheme()
const containerRef = ref<HTMLElement>()
const map = shallowRef<L.Map>()
let layer: L.LayerGroup | null = null
let allPoints: L.LatLng[] = []
const isZoomed = ref(false)

// Vue d'ensemble : tous les lieux exacts et tous les repères.
const fitAll = () => {
  if (!map.value || !allPoints.length) return
  map.value.fitBounds(L.latLngBounds(allPoints), { paddingTopLeft: [30, 70], paddingBottomRight: [30, 30], maxZoom: 8 })
  isZoomed.value = false
}

// Zoom sur une photo : la vignette et le repère aux extrémités de la carte (+ ~55 px en haut, la
// vignette dépasse au-dessus de son point).
const zoomOn = (answer: L.LatLng, guess: L.LatLng | null) => {
  const m = map.value
  if (!m) return
  if (guess) m.fitBounds(L.latLngBounds([answer, guess]), { paddingTopLeft: [30, 75], paddingBottomRight: [30, 30], maxZoom: 16 })
  else m.setView(answer, 10)
  isZoomed.value = true
}

const primary = (): string => {
  const color = theme.current.value.colors.primary
  return typeof color === 'string' ? color : PALETTE.pmForest
}

const formatKm = (km: number) => (km < 1 ? `${Math.round(km * 1000)} m` : `${Math.round(km).toLocaleString('fr-FR')} km`)

const render = () => {
  const m = map.value
  if (!m) return
  layer?.remove()
  layer = L.layerGroup().addTo(m)
  const points: L.LatLng[] = []

  for (const round of props.rounds) {
    const answer = L.latLng(round.answer.latitude, round.answer.longitude)
    points.push(answer)
    const answerMarker = L.marker(answer, {
      zIndexOffset: 1000,
      icon: buildPhotoMarkerIcon(challengeService.photoSrc(round.photoUrl))
    }).addTo(layer)

    const mine = round.guesses.find((g) => g.isMe)
    if (!mine) {
      answerMarker.on('click', () => zoomOn(answer, null))
      continue
    }
    // Repère du joueur sur la copie du monde la plus proche du lieu exact (trait le plus court).
    let lng = mine.longitude
    while (lng - answer.lng > 180) lng -= 360
    while (answer.lng - lng > 180) lng += 360
    const guess = L.latLng(mine.latitude, lng)
    points.push(guess)
    answerMarker.on('click', () => zoomOn(answer, guess))
    L.polyline([guess, answer], { color: primary(), weight: 2, opacity: 0.9, dashArray: '6 6' }).addTo(layer)
    // Distance affichée au milieu du trait (calculé ici : getCenter() exige une carte déjà affichée).
    L.tooltip({ permanent: true, direction: 'center', className: 'results-map__distance' })
      .setLatLng(L.latLng((guess.lat + answer.lat) / 2, (guess.lng + answer.lng) / 2))
      .setContent(formatKm(mine.distanceKm))
      .addTo(layer)
    L.marker(guess, {
      icon: L.divIcon({
        className: '',
        html: `<span style="display:flex;align-items:center;justify-content:center;width:24px;height:24px;border-radius:50%;
          background:${primary()};color:rgb(var(--v-theme-pmWhite));font:800 var(--pm-text-xs) sans-serif;border:2px solid rgb(var(--v-theme-pmWhite));box-shadow:var(--pm-shadow-strong)">
          ${round.round}</span>`,
        iconSize: [24, 24],
        iconAnchor: [12, 12]
      })
    })
      .on('click', () => zoomOn(answer, guess))
      .addTo(layer)
  }

  allPoints = points
  fitAll()
}

onMounted(() => {
  if (!containerRef.value) return
  // Vue initiale avant d'ajouter quoi que ce soit (sans elle, Leaflet diffère l'ajout des tracés).
  map.value = L.map(containerRef.value, { worldCopyJump: true, minZoom: 1 }).setView([20, 0], 1)
  addChallengeBaseLayers(map.value)
  render()
})

watch(() => props.rounds, render)

onBeforeUnmount(() => {
  map.value?.remove()
  map.value = undefined
})
</script>

<style scoped>
.results-map-wrapper {
  position: relative;
  width: 100%;
  height: 100%;
}

.results-map__overview {
  position: absolute;
  top: 10px;
  right: 10px;
  z-index: 1000;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 6px 12px;
  border: none;
  border-radius: var(--pm-radius-pill);
  font-size: var(--pm-text-sm);
  font-weight: 700;
  color: rgb(var(--v-theme-pmWhite));
  background: rgba(var(--v-theme-pmInk), var(--pm-alpha-75));
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
  cursor: pointer;
}

/* Repères et vignettes cliquables : zoom sur la photo. */
.results-map :deep(.leaflet-marker-icon) {
  cursor: pointer;
}

.results-map {
  width: 100%;
  height: 100%;
  min-height: 320px;
  border-radius: var(--pm-radius-lg);
  overflow: hidden;
}


/* Étiquette de distance posée sur le trait. */
.results-map :deep(.results-map__distance) {
  padding: 2px 7px;
  border: none;
  border-radius: var(--pm-radius-pill);
  font-size: var(--pm-text-xs);
  font-weight: 800;
  color: rgb(var(--v-theme-pmWhite));
  background: rgba(var(--v-theme-pmInk), var(--pm-alpha-75));
  box-shadow: none;
}

.results-map :deep(.results-map__distance::before) {
  display: none;
}
</style>
