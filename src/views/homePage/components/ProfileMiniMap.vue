<template>
  <!-- Aperçu « Globe » d'un profil (HomeProfileShortcuts.vue) : carte du monde plate avec un point par
       endroit photographié, cadrée sur ces points (un voyageur resté en Europe voit l'Europe, pas un
       planisphère presque vide). Quelques points pulsent. Image décorative : le texte de la tuile dit
       déjà combien il y a de photos. -->
  <svg class="mini-map" :viewBox="viewBox" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <path :d="WORLD_LAND_PATH" class="mini-map__land" />
    <circle
      v-for="(dot, i) in dots"
      :key="i"
      :cx="dot.x"
      :cy="dot.y"
      :r="dotRadius"
      class="mini-map__dot"
      :class="{ 'mini-map__dot--pulse': i < PULSING_DOTS }"
      :style="{ animationDelay: `${i * 0.6}s`, transformOrigin: `${dot.x}px ${dot.y}px` }"
    />
  </svg>
</template>

<script setup lang="ts">
import { WORLD_LAND_PATH, worldMapPoint } from '@/helpers/WorldMap.helper'
import { computed } from 'vue'

const props = defineProps<{ points: [number, number][] }>()

const PULSING_DOTS = 3
// Proportions du cadre (largeur / hauteur), proches de celles de la tuile.
const ASPECT = 2
// Plus petit cadre : 50° de large, pour qu'une seule ville reste située dans son pays.
const MIN_WIDTH = 100
// Sans point : le monde, sans les pôles.
const WORLD = { x: 0, y: 30, width: 720, height: 270 }

const dots = computed(() => props.points.map(([lat, lng]) => worldMapPoint(lat, lng)))

const frame = computed(() => {
  if (!dots.value.length) return WORLD
  const xs = dots.value.map((d) => d.x)
  const ys = dots.value.map((d) => d.y)
  const minX = Math.min(...xs)
  const maxX = Math.max(...xs)
  const minY = Math.min(...ys)
  const maxY = Math.max(...ys)
  // Marge de 25 % autour des points, puis cadre agrandi aux bonnes proportions.
  let width = Math.max(MIN_WIDTH, (maxX - minX) * 1.25)
  let height = Math.max((maxY - minY) * 1.25, width / ASPECT)
  width = Math.max(width, height * ASPECT)
  if (width > WORLD.width) {
    width = WORLD.width
    height = Math.min(height, WORLD.height)
  }
  const cx = (minX + maxX) / 2
  const cy = (minY + maxY) / 2
  return { x: cx - width / 2, y: cy - height / 2, width, height }
})

const viewBox = computed(() => {
  const f = frame.value
  return `${f.x.toFixed(1)} ${f.y.toFixed(1)} ${f.width.toFixed(1)} ${f.height.toFixed(1)}`
})

// Points de la même taille à l'écran quel que soit le cadrage.
const dotRadius = computed(() => (frame.value.width / 110).toFixed(2))
</script>

<style scoped>
.mini-map {
  display: block;
  width: 100%;
  height: 100%;
  background: rgba(var(--v-theme-primary), var(--pm-alpha-8));
}

.mini-map__land {
  fill: rgba(var(--v-theme-on-surface), var(--pm-alpha-12));
  stroke: rgb(var(--v-theme-surface));
  stroke-width: 0.6;
  vector-effect: non-scaling-stroke;
}

.mini-map__dot {
  fill: rgb(var(--v-theme-primary));
  stroke: rgb(var(--v-theme-surface));
  stroke-width: 1.5;
  vector-effect: non-scaling-stroke;
}

.mini-map__dot--pulse {
  animation: mini-map-pulse 2.4s ease-in-out infinite;
}

@keyframes mini-map-pulse {
  0%,
  100% {
    transform: scale(1);
  }
  50% {
    transform: scale(1.7);
  }
}

@media (prefers-reduced-motion: reduce) {
  .mini-map__dot--pulse {
    animation: none;
  }
}
</style>
