<template>
  <div class="map-bg" :style="size">
    <img :src="mapUrl" class="map-bg__image" alt="" />

    <svg class="map-bg__route-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <path :d="pathD" class="map-bg__route" vector-effect="non-scaling-stroke" />
      <circle :cx="pointA.x" :cy="pointA.y" r="1.1" class="map-bg__pulse" vector-effect="non-scaling-stroke" />
      <circle :cx="pointA.x" :cy="pointA.y" r="0.6" class="map-bg__point map-bg__point--a" vector-effect="non-scaling-stroke" />
      <circle :cx="pointB.x" :cy="pointB.y" r="0.7" class="map-bg__point map-bg__point--b" vector-effect="non-scaling-stroke" />
    </svg>

    <div class="map-bg__traveler" :style="travelerStyle">
      <div class="map-bg__traveler-avatar">
        <div class="map-bg__traveler-avatar-inner" :class="{ 'map-bg__traveler-avatar-inner--flip': facingLeft }">
          <v-icon :icon="traveler.icon" size="24" color="white" />
        </div>
      </div>
      <span class="map-bg__traveler-name">{{ traveler.label }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
// Carte animée de l'écran de démarrage du serveur (ColdStartScreen.vue ; avant, de l'ancien écran
// de chargement AppLoader.vue) : une carte illustrée tirée au sort parmi assets/maps/, avec un
// trajet en pointillés entre deux points tirés au sort, parcouru par une pastille (appareil photo,
// carte, localisation ou album, tirée au sort) et son nom. Le composant est remonté à chaque
// affichage (v-if côté parent) : un simple appel au niveau racine du <script setup> suffit donc à
// tout retirer au sort à chaque fois, sans watcher.
import { mdiBookOpenPageVariantOutline, mdiCameraOutline, mdiMapMarkerOutline, mdiMapOutline } from '@mdi/js'
// Cartes en WebP (1200 px, 50 à 170 ko) : les SVG d'origine pesaient jusqu'à 6 Mo.
import map1 from '@/assets/maps/map1.webp'
import map2 from '@/assets/maps/map2.webp'
import map3 from '@/assets/maps/map3.webp'
import map4 from '@/assets/maps/map4.webp'
import map5 from '@/assets/maps/map5.webp'
import mapMasks from '@/assets/maps/mapMasks.json'
import { computed, onUnmounted, ref } from 'vue'

// Taille de la carte (par défaut, la grande carte de l'ancien écran de chargement). `fit` : cadre aux
// proportions des cartes (4:3, assets/maps/), la carte est alors visible en entier, même sur un
// écran étroit (la hauteur découle de la largeur).
const props = withDefaults(defineProps<{ width?: string; height?: string; fit?: boolean }>(), {
  width: 'min(88vw, 980px)',
  height: 'min(58vh, 620px)',
  fit: false
})
const size = computed(() => (props.fit ? { width: props.width, aspectRatio: '4 / 3' } : { width: props.width, height: props.height }))

// Masque terre/mer associé à chaque carte (généré hors-ligne par échantillonnage des pixels de
// chaque SVG, cf. script de génération) : une grille de '1' (terre) / '0' (mer), pour que les
// points A/B tirés au sort tombent toujours sur la terre plutôt qu'en pleine mer.
type MapMask = { width: number; height: number; rows: string[] }
const MAPS: { url: string; mask: MapMask }[] = [
  { url: map1, mask: mapMasks.map1 },
  { url: map2, mask: mapMasks.map2 },
  { url: map3, mask: mapMasks.map3 },
  { url: map4, mask: mapMasks.map4 },
  { url: map5, mask: mapMasks.map5 }
]
const selectedMap = MAPS[Math.floor(Math.random() * MAPS.length)]!
const mapUrl = selectedMap.url
const mapMask = selectedMap.mask

// Tout l'espace est exprimé en pourcentage (0-100) de la zone d'affichage, indépendamment des
// dimensions réelles de l'image de carte (affichée en `object-fit: cover`) : le trajet et l'avatar
// restent ainsi toujours alignés avec ce qui est effectivement visible à l'écran, quel que soit le
// ratio de la carte tirée au sort ou de la fenêtre.
const MARGIN = 12
// Distance minimale entre A et B (en % de la diagonale) : évite un trajet trop court/peu lisible.
const MIN_DISTANCE = 38

type Point = { x: number; y: number }

const randomBetween = (min: number, max: number) => min + Math.random() * (max - min)
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)

// Lit le masque terre/mer de la carte tirée au sort : true si le point (en % 0-100) tombe sur la
// terre plutôt que sur la mer.
const isOnLand = (p: Point) => {
  const col = Math.min(mapMask.width - 1, Math.max(0, Math.floor((p.x / 100) * mapMask.width)))
  const row = Math.min(mapMask.height - 1, Math.max(0, Math.floor((p.y / 100) * mapMask.height)))
  return mapMask.rows[row]?.[col] === '1'
}

const randomPoint = (): Point => {
  let p: Point
  let tries = 0
  do {
    p = { x: randomBetween(MARGIN, 100 - MARGIN), y: randomBetween(MARGIN, 100 - MARGIN) }
    tries++
  } while (!isOnLand(p) && tries < 40)
  return p
}

const pointA = ref(randomPoint())
const pointB = ref(randomPoint())

let attempts = 0
while (distance(pointA.value, pointB.value) < MIN_DISTANCE && attempts < 20) {
  pointB.value = randomPoint()
  attempts++
}

// Point de contrôle d'une courbe de Bézier quadratique : décalage perpendiculaire aléatoire au
// milieu du segment A-B pour un tracé "route" incurvé plutôt qu'une ligne droite.
const controlPoint = computed(() => {
  const midX = (pointA.value.x + pointB.value.x) / 2
  const midY = (pointA.value.y + pointB.value.y) / 2
  const dx = pointB.value.x - pointA.value.x
  const dy = pointB.value.y - pointA.value.y
  const dist = Math.hypot(dx, dy) || 1
  const perpX = -dy / dist
  const perpY = dx / dist
  const bend = randomBetween(dist * 0.15, dist * 0.32) * (Math.random() < 0.5 ? 1 : -1)
  return { x: midX + perpX * bend, y: midY + perpY * bend }
})

const pathD = computed(
  () =>
    `M ${pointA.value.x} ${pointA.value.y} Q ${controlPoint.value.x} ${controlPoint.value.y} ${pointB.value.x} ${pointB.value.y}`
)

// Point sur la courbe de Bézier quadratique A→C→B au paramètre t (0 = A, 1 = B).
const bezierPoint = (t: number): Point => {
  const a = pointA.value
  const b = pointB.value
  const c = controlPoint.value
  const mt = 1 - t
  return {
    x: mt * mt * a.x + 2 * mt * t * c.x + t * t * b.x,
    y: mt * mt * a.y + 2 * mt * t * c.y + t * t * b.y
  }
}

// Dérivée (non normalisée) de la même courbe, utilisée uniquement pour connaître le sens de
// déplacement horizontal (afin de retourner l'avatar quand il "marche" vers la gauche).
const bezierTangentX = (t: number): number => {
  const a = pointA.value
  const b = pointB.value
  const c = controlPoint.value
  const mt = 1 - t
  return 2 * mt * (c.x - a.x) + 2 * t * (b.x - c.x)
}

const easeInOutSine = (t: number) => -(Math.cos(Math.PI * t) - 1) / 2

const LEG_DURATION_MS = 6500
const travelerPos = ref(bezierPoint(0))
const facingLeft = ref(false)

let rafId: number | null = null
const animate = (now: number) => {
  const cycle = (now % (LEG_DURATION_MS * 2)) / LEG_DURATION_MS
  const t = cycle <= 1 ? cycle : 2 - cycle
  const eased = easeInOutSine(t)
  travelerPos.value = bezierPoint(eased)
  facingLeft.value = bezierTangentX(eased) * (cycle <= 1 ? 1 : -1) < 0
  rafId = requestAnimationFrame(animate)
}
rafId = requestAnimationFrame(animate)
onUnmounted(() => {
  if (rafId !== null) cancelAnimationFrame(rafId)
})

const travelerStyle = computed(() => ({
  left: `${travelerPos.value.x}%`,
  top: `${travelerPos.value.y}%`
}))

const TRAVELERS = [
  { icon: mdiCameraOutline, label: 'Appareil photo' },
  { icon: mdiMapOutline, label: 'Carte' },
  { icon: mdiMapMarkerOutline, label: 'Localisation' },
  { icon: mdiBookOpenPageVariantOutline, label: 'Album' }
]
const traveler = TRAVELERS[Math.floor(Math.random() * TRAVELERS.length)]!
</script>

<style scoped lang="scss">
.map-bg {
  position: relative;
  overflow: hidden;
  border-radius: var(--pm-radius-xl);
  box-shadow: var(--pm-shadow-lg);
  flex-shrink: 0;
}

.map-bg__image {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  opacity: var(--pm-alpha-60);
}

.map-bg__route-svg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}

.map-bg__route {
  fill: none;
  stroke: rgb(var(--v-theme-primary));
  stroke-width: 3;
  stroke-linecap: round;
  stroke-dasharray: 3 14;
  opacity: var(--pm-alpha-75);
  animation: map-route-flow 1.4s linear infinite;
}

/* -34 = -2 * (3 + 14) : un multiple exact de la période du pointillé, pour une boucle sans à-coup. */
@keyframes map-route-flow {
  to {
    stroke-dashoffset: -34;
  }
}

.map-bg__point {
  fill: rgb(var(--v-theme-primary));
}

.map-bg__point--b {
  fill: rgb(var(--v-theme-pmAmber));
}

.map-bg__pulse {
  fill: rgb(var(--v-theme-primary));
  opacity: var(--pm-alpha-50);
  transform-box: fill-box;
  transform-origin: center;
  animation: map-point-pulse 1.8s ease-out infinite;
}

@keyframes map-point-pulse {
  0% {
    transform: scale(0.6);
    opacity: var(--pm-alpha-50);
  }
  100% {
    transform: scale(2.2);
    opacity: 0;
  }
}

.map-bg__traveler {
  position: absolute;
  z-index: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  transform: translate(-50%, -50%);
  pointer-events: none;
}

.map-bg__traveler-avatar {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  overflow: hidden;
  background-color: rgb(var(--v-theme-primary));
  border: 2px solid rgb(var(--v-theme-pmWhite));
  box-shadow: var(--pm-shadow-strong);
  animation: map-traveler-bob 0.6s ease-in-out infinite alternate;
}

.map-bg__traveler-avatar-inner {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: rgb(var(--v-theme-pmWhite));
  font-weight: 700;
  font-size: var(--pm-text-xl);
  transition: transform 0.2s ease;

  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
}

.map-bg__traveler-avatar-inner--flip {
  transform: scaleX(-1);
}

@keyframes map-traveler-bob {
  from {
    transform: translateY(0);
  }
  to {
    transform: translateY(-4px);
  }
}

.map-bg__traveler-name {
  padding: 2px 10px;
  border-radius: var(--pm-radius-pill);
  background-color: rgba(var(--v-theme-pmBlack), var(--pm-alpha-60));
  color: rgb(var(--v-theme-pmWhite));
  font-size: var(--pm-text-2xs);
  font-weight: 600;
  white-space: nowrap;
  max-width: 140px;
  overflow: hidden;
  text-overflow: ellipsis;
}
</style>
