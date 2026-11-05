<template>
  <!-- Petites illustrations animées des cartes de la section « Communauté » de /bienvenue (SVG + CSS,
       en boucle). Même dessin en petit dans la carte et en grand dans sa fenêtre. -->
  <svg viewBox="0 0 200 120" class="ci" :class="`ci--${kind}`" aria-hidden="true">
    <!-- Listes d'adresses : la ligne la plus likée remonte en tête -->
    <g v-if="kind === 'lists'">
      <rect x="40" y="8" width="120" height="104" rx="10" class="ci-card" />
      <rect x="40" y="8" width="120" height="22" rx="10" class="ci-primary" />
      <rect x="40" y="20" width="120" height="10" class="ci-primary" />
      <rect x="50" y="15" width="56" height="5" rx="2.5" class="ci-white" />
      <g v-for="(row, i) in LIST_ROWS" :key="i" class="ci-list-row" :class="`ci-list-row--${i}`">
        <rect x="48" :y="38 + i * 24" width="104" height="18" rx="5" class="ci-card ci-outline" />
        <circle cx="58" :cy="47 + i * 24" r="5" :fill="row.color" />
        <rect x="67" :y="44 + i * 24" :width="row.width" height="4" rx="2" class="ci-ink" />
        <rect x="67" :y="50 + i * 24" width="22" height="3" rx="1.5" class="ci-faint" />
        <path
          :d="`M140 ${45 + i * 24} c-1.6-2.6-5.6-1.6-5.6 1.2 0 2.4 5.6 5.4 5.6 5.4s5.6-3 5.6-5.4c0-2.8-4-3.8-5.6-1.2z`"
          :class="['ci-heart', i === 2 && 'ci-heart--pop']"
        />
      </g>
    </g>

    <!-- Fil d'actualité : les publications défilent, une reçoit un like -->
    <g v-else-if="kind === 'feed'">
      <defs>
        <clipPath id="ci-feed-clip"><rect x="60" y="6" width="80" height="108" rx="12" /></clipPath>
      </defs>
      <rect x="60" y="6" width="80" height="108" rx="12" class="ci-card ci-outline" />
      <g clip-path="url(#ci-feed-clip)">
        <g class="ci-feed-scroll">
          <g v-for="i in 4" :key="i" :transform="`translate(0 ${(i - 1) * 62})`">
            <circle cx="72" cy="20" r="5" :fill="AVATARS[(i - 1) % 2]" />
            <rect x="81" y="17" width="30" height="4" rx="2" class="ci-ink" />
            <rect x="68" y="30" width="64" height="30" rx="5" :class="`ci-photo ci-photo--${(i - 1) % 2}`" />
            <path
              d="M74 66 c-1.4-2.3-5-1.4-5 1 0 2.2 5 4.8 5 4.8s5-2.6 5-4.8c0-2.4-3.6-3.3-5-1z"
              class="ci-heart"
              :class="i % 2 === 0 && 'ci-heart--pop'"
            />
            <rect x="84" y="66" width="18" height="3.5" rx="1.75" class="ci-faint" />
          </g>
        </g>
      </g>
    </g>

    <!-- Recherche par thème : on tape « plage », les photos apparaissent -->
    <g v-else-if="kind === 'themes'">
      <rect x="30" y="10" width="140" height="22" rx="11" class="ci-card ci-outline" />
      <circle cx="44" cy="21" r="5" fill="none" class="ci-stroke" stroke-width="2" />
      <path d="M48 25 l4 4" class="ci-stroke" stroke-width="2" stroke-linecap="round" />
      <text x="58" y="25.5" class="ci-text">#plage</text>
      <rect x="58" y="14" width="42" height="14" class="ci-type-mask" />
      <rect x="57" y="15" width="1.5" height="12" class="ci-caret" />
      <g v-for="i in 8" :key="i">
        <rect
          :x="30 + ((i - 1) % 4) * 36"
          :y="42 + Math.floor((i - 1) / 4) * 38"
          width="32"
          height="32"
          rx="5"
          class="ci-tile"
          :class="`ci-photo ci-photo--${(i - 1) % 3}`"
          :style="{ animationDelay: `${1.2 + (i - 1) * 0.12}s` }"
        />
      </g>
    </g>

    <!-- Voyageurs : chaque fiche montre un aperçu de ses photos et les thèmes qui le décrivent -->
    <g v-else-if="kind === 'users'">
      <defs>
        <clipPath v-for="k in 3" :id="`ci-user-photo-${k}`" :key="k">
          <rect :x="96 + (k - 1) * 31" y="0" width="28" height="28" rx="4" />
        </clipPath>
      </defs>
      <g
        v-for="(traveler, i) in TRAVELERS"
        :key="traveler.name"
        class="ci-traveler"
        :transform="`translate(0 ${8 + i * 56})`"
        :style="{ animationDelay: `${i * 0.5}s` }"
      >
        <rect x="8" y="0" width="184" height="48" rx="8" class="ci-card ci-outline" />
        <circle cx="24" cy="15" r="8" :fill="traveler.color" />
        <path
          d="M24 11.8 a2.6 2.6 0 1 1 0 0.01 M19.4 20.4 c0.9-3 2.6-4.2 4.6-4.2 s3.7 1.2 4.6 4.2"
          class="ci-white-stroke"
          fill="none"
        />
        <text x="37" y="13" class="ci-name">{{ traveler.name }}</text>
        <text x="37" y="21" class="ci-meta">{{ traveler.meta }}</text>
        <!-- Thèmes -->
        <g
          v-for="(theme, t) in traveler.themes"
          :key="theme"
          class="ci-theme"
          :style="{ animationDelay: `${1.2 + i * 0.5 + t * 0.15}s` }"
        >
          <rect :x="13 + t * 41" y="30" width="39" height="11" rx="5.5" class="ci-theme-bg" />
          <text :x="32.5 + t * 41" y="37.6" text-anchor="middle" class="ci-theme-text">#{{ theme }}</text>
        </g>
        <!-- Aperçu des photos -->
        <g transform="translate(0 10)">
          <image
            v-for="k in 3"
            :key="k"
            :href="traveler.photos[k - 1]"
            :x="96 + (k - 1) * 31"
            y="0"
            width="28"
            height="28"
            preserveAspectRatio="xMidYMid slice"
            :clip-path="`url(#ci-user-photo-${k})`"
            class="ci-user-photo"
            :style="{ animationDelay: `${0.5 + i * 0.5 + k * 0.15}s` }"
          />
        </g>
      </g>
    </g>

    <!-- Carte de la communauté : le globe tourne, des photos s'allument -->
    <g v-else-if="kind === 'globe'">
      <defs>
        <clipPath id="ci-globe-clip"><circle cx="100" cy="62" r="48" /></clipPath>
      </defs>
      <circle cx="100" cy="62" r="52" class="ci-halo" />
      <circle cx="100" cy="62" r="48" class="ci-sea" />
      <g clip-path="url(#ci-globe-clip)">
        <g class="ci-globe-land">
          <path v-for="(d, i) in GLOBE_LAND" :key="i" :d="d" class="ci-land" />
        </g>
        <ellipse
          v-for="i in 3"
          :key="i"
          cx="100"
          cy="62"
          rx="48"
          ry="48"
          class="ci-meridian"
          :style="{ animationDelay: `${-(i - 1) * 2}s` }"
        />
        <path d="M52 62 h96 M58 38 h84 M58 86 h84" class="ci-parallel" />
      </g>
      <g v-for="(spot, i) in GLOBE_SPOTS" :key="i" class="ci-spot" :style="{ animationDelay: `${i * 0.5}s` }">
        <rect :x="spot[0] - 7" :y="spot[1] - 7" width="14" height="14" rx="3" :class="`ci-photo ci-photo--${i % 3}`" />
        <rect :x="spot[0] - 7" :y="spot[1] - 7" width="14" height="14" rx="3" class="ci-spot-frame" />
      </g>
    </g>

    <!-- Défi : un repère tombe sur la carte, la distance au vrai lieu, le score -->
    <g v-else-if="kind === 'defi'">
      <rect x="14" y="20" width="56" height="44" rx="6" class="ci-photo ci-photo--1" />
      <rect x="14" y="20" width="56" height="44" rx="6" class="ci-spot-frame" />
      <text x="42" y="48" text-anchor="middle" class="ci-question">?</text>
      <rect x="78" y="10" width="110" height="80" rx="8" class="ci-sea" />
      <path
        d="M90 30 q14 -10 30 0 t28 4 q10 10 -4 18 t-30 4 q-18 4 -24 -10 z M150 58 q12 -6 24 2 q6 12 -8 18 q-14 2 -16 -20 z"
        class="ci-land"
      />
      <path d="M120 44 L160 66" class="ci-guess-line" pathLength="1" />
      <g class="ci-guess-pin">
        <path d="M120 44 c-5 -6 -9 -9 -9 -14 a9 9 0 0 1 18 0 c0 5 -4 8 -9 14 z" class="ci-primary" />
        <circle cx="120" cy="30" r="3.2" class="ci-white" />
      </g>
      <g class="ci-flag">
        <path d="M160 66 v-14" class="ci-stroke" stroke-width="1.8" />
        <path d="M160 52 h10 l-3 4 l3 4 h-10 z" :fill="PALETTE.pmRed" />
      </g>
      <g class="ci-score">
        <rect x="58" y="96" width="84" height="18" rx="9" class="ci-primary" />
        <text x="100" y="108.5" text-anchor="middle" class="ci-score-text">+ 4 820 pts</text>
      </g>
    </g>
  </svg>
</template>

<script setup lang="ts">
import type { ILandingCommunityKind } from '../landingFeatures'
import { landingThumb } from './landingAnim'
import { PALETTE } from '@/assets/styles/palette'

defineProps<{ kind: ILandingCommunityKind }>()

const AVATARS = [PALETTE.pmRed, PALETTE.pmOrange, PALETTE.pmSky]
// Fiches de l'annuaire : aperçu de quelques photos et thèmes photo de chacun.
const TRAVELERS = [
  {
    name: 'Léa',
    meta: '14 pays · 32 albums',
    color: PALETTE.pmRed,
    themes: ['plage', 'food'],
    photos: [landingThumb(2), landingThumb(8), landingThumb(14)]
  },
  {
    name: 'Tom',
    meta: '9 pays · 18 albums',
    color: PALETTE.pmSky,
    themes: ['rando', 'montagne'],
    photos: [landingThumb(5), landingThumb(11), landingThumb(20)]
  }
]
const LIST_ROWS = [
  { color: PALETTE.pmBronze, width: 48 },
  { color: PALETTE.pmMapBlue, width: 34 },
  { color: PALETTE.pmCoral, width: 42 }
]
// Continents stylisés (défilent derrière les méridiens) et photos posées sur le globe.
const GLOBE_LAND = [
  'M40 40 q12 -12 26 -6 q8 8 0 18 q-10 10 -20 4 q-10 -6 -6 -16 z',
  'M78 30 q14 -6 22 4 q4 12 -6 16 q-14 2 -16 -8 z M84 58 q12 -2 14 10 q-2 16 -10 20 q-8 -10 -4 -30 z',
  'M112 34 q20 -8 34 4 q6 10 -6 14 q-14 4 -22 -4 q-8 -6 -6 -14 z M132 66 q10 -2 12 8 q-4 10 -12 6 q-4 -8 0 -14 z',
  'M160 40 q12 -12 26 -6 q8 8 0 18 q-10 10 -20 4 q-10 -6 -6 -16 z'
]
const GLOBE_SPOTS: [number, number][] = [
  [80, 44],
  [114, 54],
  [96, 80],
  [128, 36]
]
</script>

<style scoped>
.ci {
  display: block;
  width: 100%;
  height: auto;
  overflow: visible;
}

.ci-card {
  fill: rgb(var(--v-theme-pmWhite));
}

.ci-outline {
  stroke: rgba(var(--v-theme-pmBlack), var(--pm-alpha-8));
  stroke-width: 1;
}

.ci-primary {
  fill: rgb(var(--v-theme-primary));
}

.ci-white {
  fill: rgb(var(--v-theme-pmWhite));
}

.ci-white-stroke {
  stroke: rgb(var(--v-theme-pmWhite));
  stroke-width: 1.6;
  stroke-linecap: round;
}

.ci-ink {
  fill: rgb(var(--v-theme-pmGraphite));
}

.ci-faint {
  fill: rgba(var(--v-theme-pmBlack), var(--pm-alpha-12));
}

.ci-stroke {
  stroke: rgb(var(--v-theme-primary));
  fill: none;
}

.ci-photo--0 {
  fill: rgb(var(--v-theme-pmWater));
}

.ci-photo--1 {
  fill: rgb(var(--v-theme-pmHoney));
}

.ci-photo--2 {
  fill: rgb(var(--v-theme-pmLeaf));
}

.ci-heart {
  fill: rgba(var(--v-theme-pmRed), var(--pm-alpha-25));
  transform-box: fill-box;
  transform-origin: center;
}

.ci-heart--pop {
  animation: ci-heart 4s ease-in-out infinite;
}

@keyframes ci-heart {
  0%,
  20% {
    fill: rgba(var(--v-theme-pmRed), var(--pm-alpha-25));
    scale: 1;
  }
  28% {
    fill: rgb(var(--v-theme-pmRed));
    scale: 1.6;
  }
  36%,
  100% {
    fill: rgb(var(--v-theme-pmRed));
    scale: 1;
  }
}

/* Listes : la 3e ligne (likée) remonte en tête, les deux autres descendent. */
.ci-list-row {
  animation: 4s ease-in-out infinite;
}

.ci-list-row--0,
.ci-list-row--1 {
  animation-name: ci-list-down;
}

.ci-list-row--2 {
  animation-name: ci-list-up;
}

@keyframes ci-list-down {
  0%,
  40% {
    translate: 0 0;
  }
  55%,
  90% {
    translate: 0 24px;
  }
  100% {
    translate: 0 0;
  }
}

@keyframes ci-list-up {
  0%,
  40% {
    translate: 0 0;
  }
  55%,
  90% {
    translate: 0 -48px;
  }
  100% {
    translate: 0 0;
  }
}

/* Fil : défilement continu vers le haut (2 publications par tour). */
.ci-feed-scroll {
  animation: ci-feed 5s linear infinite;
}

@keyframes ci-feed {
  from {
    translate: 0 0;
  }
  to {
    translate: 0 -124px;
  }
}

/* Thèmes : le mot se tape (cache qui glisse), puis les vignettes apparaissent. */
.ci-text {
  font-size: var(--pm-text-2xs);
  font-weight: 700;
  fill: rgb(var(--v-theme-pmGraphite));
}

.ci-type-mask {
  fill: rgb(var(--v-theme-pmWhite));
  animation: ci-type 4.5s steps(6) infinite;
  transform-box: fill-box;
  transform-origin: right;
}

@keyframes ci-type {
  0%,
  8% {
    scale: 1 1;
  }
  28%,
  100% {
    scale: 0 1;
  }
}

.ci-caret {
  fill: rgb(var(--v-theme-primary));
  animation: ci-caret 4.5s linear infinite;
}

@keyframes ci-caret {
  0%,
  8% {
    translate: 0 0;
  }
  28%,
  100% {
    translate: 42px 0;
  }
}

.ci-tile {
  opacity: 0;
  transform-box: fill-box;
  transform-origin: center;
  animation: ci-tile 4.5s ease infinite;
}

@keyframes ci-tile {
  0% {
    opacity: 0;
    scale: 0.6;
  }
  10%,
  80% {
    opacity: 1;
    scale: 1;
  }
  95%,
  100% {
    opacity: 0;
    scale: 1;
  }
}

/* Voyageurs : la fiche arrive, ses photos puis ses thèmes apparaissent ; le tout s'efface en fin de tour. */
.ci-traveler {
  animation: ci-traveler 5s ease infinite both;
}

@keyframes ci-traveler {
  0% {
    opacity: 0;
    translate: -10px 0;
  }
  8%,
  88% {
    opacity: 1;
    translate: 0 0;
  }
  100% {
    opacity: 0;
    translate: 0 0;
  }
}

.ci-name {
  font-size: 8.5px;
  font-weight: 800;
  fill: rgb(var(--v-theme-pmGraphite));
}

.ci-meta {
  font-size: 5.5px;
  fill: rgba(var(--v-theme-pmBlack), var(--pm-alpha-50));
}

.ci-user-photo,
.ci-theme {
  opacity: 0;
  transform-box: fill-box;
  transform-origin: center;
  animation: ci-pop 5s ease infinite both;
}

@keyframes ci-pop {
  0% {
    opacity: 0;
    scale: 0.5;
  }
  8%,
  80% {
    opacity: 1;
    scale: 1;
  }
  90%,
  100% {
    opacity: 0;
    scale: 1;
  }
}

.ci-theme-bg {
  fill: rgba(var(--v-theme-primary), var(--pm-alpha-12));
}

.ci-theme-text {
  font-size: 5.2px;
  font-weight: 800;
  fill: rgb(var(--v-theme-primary));
}

/* Globe : continents qui défilent, méridiens qui tournent, photos qui s'allument. */
.ci-halo {
  fill: rgba(var(--v-theme-primary), var(--pm-alpha-12));
}

.ci-sea {
  fill: rgb(var(--v-theme-pmPaper));
}

.ci-land {
  fill: rgb(var(--v-theme-primary));
  opacity: var(--pm-alpha-90);
}

.ci-globe-land {
  animation: ci-globe 9s linear infinite;
}

@keyframes ci-globe {
  from {
    translate: -60px 0;
  }
  to {
    translate: 60px 0;
  }
}

.ci-meridian {
  fill: none;
  stroke: rgba(var(--v-theme-pmWhite), var(--pm-alpha-75));
  stroke-width: 0.8;
  animation: ci-meridian 6s linear infinite;
}

@keyframes ci-meridian {
  0% {
    rx: 48px;
  }
  50% {
    rx: 0;
  }
  100% {
    rx: 48px;
  }
}

.ci-parallel {
  stroke: rgba(var(--v-theme-pmWhite), var(--pm-alpha-50));
  stroke-width: 0.8;
  fill: none;
}

.ci-spot {
  opacity: 0;
  transform-box: fill-box;
  transform-origin: center;
  animation: ci-spot 4s ease infinite;
}

@keyframes ci-spot {
  0% {
    opacity: 0;
    scale: 0.4;
  }
  12%,
  60% {
    opacity: 1;
    scale: 1;
  }
  75%,
  100% {
    opacity: 0;
    scale: 1;
  }
}

.ci-spot-frame {
  fill: none;
  stroke: rgb(var(--v-theme-pmWhite));
  stroke-width: 1.6;
}

/* Défi : le repère tombe, la ligne jusqu'au vrai lieu se trace, le score s'affiche. */
.ci-question {
  font-size: var(--pm-text-2xl);
  font-weight: 800;
  fill: rgb(var(--v-theme-pmWhite));
}

.ci-guess-pin {
  animation: ci-pin 4.5s ease infinite;
}

@keyframes ci-pin {
  0%,
  8% {
    translate: 0 -40px;
    opacity: 0;
  }
  20%,
  90% {
    translate: 0 0;
    opacity: 1;
  }
  100% {
    opacity: 0;
  }
}

.ci-guess-line {
  fill: none;
  stroke: rgb(var(--v-theme-pmGraphite));
  stroke-width: 1.4;
  stroke-dasharray: 0.06 0.04;
  animation: ci-line 4.5s ease infinite;
}

@keyframes ci-line {
  0%,
  25% {
    stroke-dasharray: 0 1;
  }
  45%,
  90% {
    stroke-dasharray: 1 0;
  }
  100% {
    stroke-dasharray: 0 1;
  }
}

.ci-flag {
  animation: ci-fade 4.5s ease infinite;
}

@keyframes ci-fade {
  0%,
  40% {
    opacity: 0;
  }
  48%,
  90% {
    opacity: 1;
  }
  100% {
    opacity: 0;
  }
}

.ci-score {
  transform-box: fill-box;
  transform-origin: center;
  animation: ci-score 4.5s ease infinite;
}

@keyframes ci-score {
  0%,
  50% {
    opacity: 0;
    scale: 0.6;
  }
  58%,
  90% {
    opacity: 1;
    scale: 1;
  }
  100% {
    opacity: 0;
  }
}

.ci-score-text {
  font-size: 9px;
  font-weight: 800;
  fill: rgb(var(--v-theme-pmWhite));
}

@media (prefers-reduced-motion: reduce) {
  .ci * {
    animation: none !important;
  }

  .ci-tile,
  .ci-user-photo,
  .ci-theme,
  .ci-spot,
  .ci-flag,
  .ci-score,
  .ci-guess-pin {
    opacity: 1;
  }

  .ci-type-mask {
    scale: 0 1;
  }
}
</style>
