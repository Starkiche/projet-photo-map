<template>
  <!-- Répartition des scores du jour : courbe lissée (densité des scores des joueurs), point "VOUS"
       sur la courbe à son score, axe 0 → score max, et le pourcentage de joueurs battus. -->
  <div class="score-curve">
    <svg :viewBox="`0 0 ${W} ${H}`" class="score-curve__svg" role="img" :aria-label="sentence">
      <path :d="areaPath" class="score-curve__area" />
      <path :d="linePath" class="score-curve__line" />
      <line :x1="PAD" :x2="W - PAD" :y1="BASE" :y2="BASE" class="score-curve__axis" />
      <g v-for="tick in ticks" :key="tick">
        <line :x1="xOf(tick)" :x2="xOf(tick)" :y1="BASE" :y2="BASE + 5" class="score-curve__axis" />
        <text :x="xOf(tick)" :y="BASE + 20" class="score-curve__tick">{{ tick.toLocaleString('fr-FR') }}</text>
      </g>
      <!-- Point "VOUS" -->
      <line :x1="myX" :x2="myX" :y1="myY - 18" :y2="myY" class="score-curve__me-line" />
      <circle :cx="myX" :cy="myY" r="5" class="score-curve__me-dot" />
      <text :x="myX" :y="myY - 24" class="score-curve__me-label">VOUS</text>
    </svg>
    <p class="score-curve__sentence">{{ sentence }}</p>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{ scores: number[]; myScore: number; maxScore: number }>()

const W = 600
const H = 210
const PAD = 16
const TOP = 40
const BASE = H - 34
const SAMPLES = 120

const xOf = (score: number) => PAD + (score / props.maxScore) * (W - 2 * PAD)

// Densité des scores (noyau gaussien) : une courbe lisse même avec peu de joueurs.
const density = (x: number, bandwidth: number) =>
  props.scores.reduce((sum, s) => sum + Math.exp(-((x - s) ** 2) / (2 * bandwidth ** 2)), 0)

const bandwidth = computed(() => {
  const n = props.scores.length
  if (n < 2) return props.maxScore * 0.08
  const mean = props.scores.reduce((a, b) => a + b, 0) / n
  const std = Math.sqrt(props.scores.reduce((a, b) => a + (b - mean) ** 2, 0) / n)
  return Math.max(props.maxScore * 0.05, 1.06 * std * n ** -0.2)
})

const curve = computed(() => {
  const pts = Array.from({ length: SAMPLES + 1 }, (_, i) => {
    const score = (i / SAMPLES) * props.maxScore
    return { score, d: density(score, bandwidth.value) }
  })
  const peak = Math.max(...pts.map((p) => p.d), 1e-9)
  return pts.map((p) => ({ x: xOf(p.score), y: BASE - (p.d / peak) * (BASE - TOP) }))
})

const linePath = computed(() => curve.value.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' '))
const areaPath = computed(() => `${linePath.value} L${xOf(props.maxScore)},${BASE} L${xOf(0)},${BASE} Z`)

const ticks = computed(() => {
  const step = props.maxScore >= 4000 ? 1000 : 500
  return Array.from({ length: Math.floor(props.maxScore / step) + 1 }, (_, i) => i * step)
})

const myX = computed(() => xOf(Math.min(props.myScore, props.maxScore)))
// Hauteur de la courbe à son score (interpolée entre les deux échantillons voisins).
const myY = computed(() => {
  const pos = (Math.min(props.myScore, props.maxScore) / props.maxScore) * SAMPLES
  const i = Math.floor(pos)
  const a = curve.value[i]!
  const b = curve.value[Math.min(SAMPLES, i + 1)]!
  return a.y + (b.y - a.y) * (pos - i)
})

// Part des autres joueurs ayant fait moins bien.
const sentence = computed(() => {
  const others = props.scores.length - 1
  if (others < 1) return 'Vous êtes le premier joueur de ce défi.'
  const lower = props.scores.filter((s) => s < props.myScore).length
  return `Mieux que ${Math.round((lower / others) * 100)} % des joueurs ce jour-là`
})
</script>

<style scoped>
.score-curve__svg {
  display: block;
  width: 100%;
  height: auto;
  overflow: visible;
}

.score-curve__area {
  fill: rgba(var(--v-theme-on-surface), var(--pm-alpha-12));
}

.score-curve__line {
  fill: none;
  stroke: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
  stroke-width: 2;
}

.score-curve__axis {
  stroke: rgba(var(--v-theme-on-surface), var(--pm-alpha-50));
  stroke-width: 1.5;
}

.score-curve__tick {
  font-size: var(--pm-text-xs);
  text-anchor: middle;
  fill: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

.score-curve__me-line {
  stroke: rgb(var(--v-theme-on-surface));
  stroke-width: 1.5;
}

.score-curve__me-dot {
  fill: rgb(var(--v-theme-primary));
  stroke: rgb(var(--v-theme-surface));
  stroke-width: 2;
}

.score-curve__me-label {
  font-size: var(--pm-text-xs);
  font-weight: 800;
  text-anchor: middle;
  letter-spacing: 0.06em;
  fill: rgb(var(--v-theme-on-surface));
}

.score-curve__sentence {
  margin: 6px 0 0;
  font-size: var(--pm-text-md);
  font-weight: 800;
  letter-spacing: 0.03em;
  text-align: center;
  text-transform: uppercase;
}
</style>
