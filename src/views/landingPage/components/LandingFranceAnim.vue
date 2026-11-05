<template>
  <!-- Le contour de la France se dessine, se remplit en tricolore, puis un trajet en pointillés relie
       quelques villes. Joué une seule fois, à la première apparition de la carte. -->
  <div class="france-anim" :class="{ 'france-anim--played': played }" aria-hidden="true">
    <svg viewBox="0 0 112 110" class="france-anim__svg">
      <defs>
        <linearGradient id="france-tricolor" gradientUnits="userSpaceOnUse" x1="4" y1="0" x2="99" y2="0">
          <stop offset="0.333" stop-color="#2f56e0" />
          <stop offset="0.333" stop-color="#ffffff" />
          <stop offset="0.667" stop-color="#ffffff" />
          <stop offset="0.667" stop-color="#e0262b" />
        </linearGradient>
        <!-- Masque qui « dessine » le trajet : le tracé visible reste en pointillés. -->
        <mask id="france-route-mask">
          <path :d="ROUTE" pathLength="1" class="france-anim__route-reveal" />
        </mask>
      </defs>

      <g class="france-anim__land">
        <path :d="MAINLAND" pathLength="1" class="france-anim__shape" />
        <path :d="CORSICA" pathLength="1" class="france-anim__shape" />
      </g>

      <g mask="url(#france-route-mask)">
        <path :d="ROUTE" class="france-anim__route-halo" />
        <path :d="ROUTE" class="france-anim__route" />
      </g>

      <g
        v-for="(city, i) in CITIES"
        :key="city.name"
        class="france-anim__pin"
        :style="{ '--pin-delay': `${1.9 + i * 0.4}s` }"
      >
        <circle v-if="city.pulse" :cx="city.x" :cy="city.y" r="2.6" class="france-anim__pulse" />
        <circle :cx="city.x" :cy="city.y" r="2.6" class="france-anim__dot" />
      </g>
    </svg>
  </div>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'

const props = defineProps<{ active: boolean }>()

// Contours simplifiés (métropole + Corse), projetés depuis de vraies coordonnées GPS — assez
// fidèles pour qu'on reconnaisse l'hexagone, pas pour faire de la cartographie.
const MAINLAND =
  'M56.4 4.6 L62.4 7.7 L68.2 11.9 L74.4 14.6 L78.3 19.8 L85.6 21.4 L97.2 26.1 L98.6 26.4 L95.7 30.3 L93.9 40.8 L89.9 42.4 L85.6 47.6 L83.4 55.0 L87.0 53.4 L89.6 58.7 L90.7 65.0 L87.4 68.1 L89.9 76.5 L93.6 80.9 L91.8 81.8 L87.0 87.0 L82.2 88.1 L78.0 86.0 L72.6 84.9 L66.0 84.9 L61.3 93.3 L62.2 95.1 L51.5 94.4 L44.3 91.2 L37.1 90.7 L29.1 87.0 L26.3 85.2 L28.0 84.1 L30.2 72.3 L31.3 62.9 L30.5 56.0 L24.0 49.2 L23.3 44.5 L17.5 41.9 L14.6 39.8 L5.2 36.1 L4.8 32.4 L5.9 30.3 L13.1 28.7 L24.7 29.8 L28.4 29.8 L27.6 24.0 L25.1 18.8 L27.6 19.3 L30.2 19.1 L31.3 22.4 L37.8 23.0 L39.9 20.9 L42.1 18.2 L47.2 16.3 L50.8 13.5 L50.8 8.3 L52.6 5.6 Z'
const CORSICA =
  'M107.3 89.1 L108.4 93.3 L107.3 99.6 L106.2 105.9 L105.5 106.1 L102.6 104.3 L102.3 100.7 L101.2 95.9 L102.3 93.3 L106.6 92.5 Z'

const CITIES = [
  { name: 'Brest', x: 9.5, y: 32.5 },
  { name: 'Paris', x: 56.3, y: 27.7, pulse: true },
  { name: 'Lyon', x: 74.2, y: 60.1 },
  { name: 'Marseille', x: 77.6, y: 83.5 }
]

const ROUTE = 'M9.5 32.5 Q 32 18 56.3 27.7 Q 72 38 74.2 60.1 Q 78 72 77.6 83.5'

const played = ref(false)
watch(
  () => props.active,
  (active) => active && (played.value = true),
  { immediate: true }
)
</script>

<style scoped>
.france-anim {
  display: flex;
  justify-content: center;
  margin-top: 12px;
}

.france-anim__svg {
  width: 190px;
  height: auto;
  overflow: visible;
}

.france-anim__shape {
  fill: url(#france-tricolor);
  fill-opacity: 0;
  stroke: white;
  stroke-width: 1.2;
  stroke-linejoin: round;
  stroke-dasharray: 1;
  stroke-dashoffset: 1;
  transition:
    stroke-dashoffset 1.6s ease-in-out,
    fill-opacity 0.8s ease 1.2s;
}

.france-anim__route {
  fill: none;
  stroke: rgb(var(--v-theme-pmNight));
  stroke-width: 1.4;
  stroke-dasharray: 2.2 2;
  stroke-linecap: round;
}

/* Liseré blanc sous les pointillés, pour qu'ils restent lisibles sur la bande bleue. */
.france-anim__route-halo {
  fill: none;
  stroke: rgba(var(--v-theme-pmWhite), var(--pm-alpha-90));
  stroke-width: 2.6;
  stroke-linecap: round;
}

.france-anim__route-reveal {
  fill: none;
  stroke: white;
  stroke-width: 4;
  stroke-dasharray: 1;
  stroke-dashoffset: 1;
  transition: stroke-dashoffset 1.4s ease-in-out 1.9s;
}

.france-anim__pin {
  opacity: 0;
  transform-box: fill-box;
  transform-origin: center;
  transform: scale(0);
  transition:
    opacity 0.3s var(--pin-delay),
    transform 0.45s cubic-bezier(0.34, 1.56, 0.64, 1) var(--pin-delay);
}

.france-anim__dot {
  fill: rgb(var(--v-theme-pmNight));
  stroke: white;
  stroke-width: 1.1;
}

.france-anim__pulse {
  fill: none;
  stroke: rgb(var(--v-theme-pmNight));
  stroke-width: 1;
  transform-box: fill-box;
  transform-origin: center;
}

.france-anim--played .france-anim__shape {
  stroke-dashoffset: 0;
  fill-opacity: 1;
}

.france-anim--played .france-anim__route-reveal {
  stroke-dashoffset: 0;
}

.france-anim--played .france-anim__pin {
  opacity: 1;
  transform: scale(1);
}

.france-anim--played .france-anim__pulse {
  animation: france-pulse 2s ease-out 3.4s infinite;
}

@keyframes france-pulse {
  0% {
    opacity: var(--pm-alpha-90);
    transform: scale(1);
  }
  100% {
    opacity: 0;
    transform: scale(3.2);
  }
}

/* Sans animation : carte directement complète. */
@media (prefers-reduced-motion: reduce) {
  .france-anim__shape,
  .france-anim__route-reveal,
  .france-anim__pin {
    transition: none;
  }

  .france-anim__shape {
    stroke-dashoffset: 0;
    fill-opacity: 1;
  }

  .france-anim__route-reveal {
    stroke-dashoffset: 0;
  }

  .france-anim__pin {
    opacity: 1;
    transform: none;
  }

  .france-anim__pulse {
    animation: none;
    display: none;
  }
}
</style>
