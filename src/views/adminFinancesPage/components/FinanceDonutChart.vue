<!-- horizontal : donut à gauche, légende à droite (carte pleine largeur), empilés sur mobile -->
<template>
  <div
    class="d-flex align-center"
    :class="horizontal ? 'flex-column flex-md-row justify-center ga-6 ga-md-10' : 'flex-column ga-5'"
  >
    <div class="donut-wrapper flex-shrink-0">
      <svg :viewBox="`0 0 ${SIZE} ${SIZE}`" class="donut" role="img" :aria-label="ariaLabel">
        <circle
          :cx="SIZE / 2"
          :cy="SIZE / 2"
          :r="RADIUS"
          fill="none"
          stroke="rgba(var(--v-theme-on-surface), var(--pm-alpha-8))"
          :stroke-width="STROKE"
        />
        <!-- Survol = mise en avant visuelle seulement ; les valeurs restent lisibles dans la légende (et le <title>). -->
        <!-- eslint-disable-next-line vuejs-accessibility/mouse-events-have-key-events, vuejs-accessibility/no-static-element-interactions -->
        <circle
          v-for="arc in arcs"
          :key="arc.key"
          :cx="SIZE / 2"
          :cy="SIZE / 2"
          :r="RADIUS"
          fill="none"
          :stroke="arc.color"
          :stroke-width="hoveredKey === arc.key ? STROKE + 6 : STROKE"
          :stroke-dasharray="arc.dasharray"
          :stroke-dashoffset="arc.dashoffset"
          :opacity="hoveredKey && hoveredKey !== arc.key ? 0.35 : 1"
          class="donut-arc"
          :transform="`rotate(-90 ${SIZE / 2} ${SIZE / 2})`"
          @mouseenter="hoveredKey = arc.key"
          @mouseleave="hoveredKey = null"
        >
          <title>{{ arc.label }} : {{ formatEuro(arc.value) }} ({{ arc.percentLabel }})</title>
        </circle>
      </svg>
      <!-- Centre : total, ou la part survolée -->
      <div class="donut-center">
        <template v-if="hoveredArc">
          <span class="donut-center__label">{{ hoveredArc.label }}</span>
          <span class="donut-center__value">{{ hoveredArc.percentLabel }}</span>
          <span class="donut-center__label">{{ formatEuro(hoveredArc.value) }}</span>
        </template>
        <template v-else>
          <span class="donut-center__label">Dépenses</span>
          <span class="donut-center__value">{{ formatEuro(total) }}</span>
        </template>
      </div>
    </div>

    <!-- Légende = vue tableau : nom, part et montant de chaque section, la couleur n'est jamais seule -->
    <div class="d-flex flex-column ga-1 w-100" :class="{ 'legend--horizontal': horizontal }">
      <!-- Survol = mise en avant visuelle seulement ; les valeurs restent lisibles dans la légende (et le <title>). -->
      <!-- eslint-disable-next-line vuejs-accessibility/mouse-events-have-key-events, vuejs-accessibility/no-static-element-interactions -->
      <div
        v-for="arc in arcs"
        :key="arc.key"
        class="legend-row d-flex align-center ga-2 px-2 py-1 rounded"
        :class="{ 'legend-row--active': hoveredKey === arc.key }"
        @mouseenter="hoveredKey = arc.key"
        @mouseleave="hoveredKey = null"
      >
        <span class="legend-dot flex-shrink-0" :style="{ background: arc.color }" />
        <span class="fin-text text-truncate flex-grow-1">{{ arc.label }}</span>
        <span class="fin-text font-weight-bold">{{ arc.percentLabel }}</span>
        <span class="fin-small text-medium-emphasis legend-amount">{{ formatEuro(arc.value) }}</span>
      </div>
      <div v-if="!arcs.length" class="fin-text text-medium-emphasis">Aucune dépense sur cette période.</div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { formatEuro } from '../helpers/financePalette'
import type { IDonutSlice } from '../interfaces/IFinance'

const props = defineProps<{ slices: IDonutSlice[]; horizontal?: boolean }>()

const SIZE = 200
const STROKE = 28
const RADIUS = (SIZE - STROKE - 8) / 2
const CIRCUMFERENCE = 2 * Math.PI * RADIUS
// Espace de 2px entre deux parts (séparateur couleur de fond)
const GAP = 2

const hoveredKey = ref<string | null>(null)

const total = computed(() => props.slices.reduce((acc, s) => acc + s.value, 0))

const arcs = computed(() => {
  let offset = 0
  const visible = props.slices.filter((s) => s.value > 0)
  return visible.map((slice) => {
    const fraction = total.value ? slice.value / total.value : 0
    const length = fraction * CIRCUMFERENCE
    const drawn = visible.length > 1 ? Math.max(length - GAP, 0.5) : length
    const arc = {
      ...slice,
      dasharray: `${drawn} ${CIRCUMFERENCE - drawn}`,
      dashoffset: -offset,
      percentLabel: `${(fraction * 100).toFixed(fraction < 0.1 ? 1 : 0)} %`
    }
    offset += length
    return arc
  })
})

const hoveredArc = computed(() => arcs.value.find((a) => a.key === hoveredKey.value) ?? null)

const ariaLabel = computed(
  () => `Répartition des dépenses : ${arcs.value.map((a) => `${a.label} ${a.percentLabel}`).join(', ')}`
)
</script>

<style scoped>
.donut-wrapper {
  position: relative;
  width: 200px;
  height: 200px;
}

.donut {
  width: 100%;
  height: 100%;
}

.donut-arc {
  cursor: pointer;
  transition:
    stroke-width 0.15s ease,
    opacity 0.15s ease;
}

.donut-center {
  position: absolute;
  inset: 44px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  pointer-events: none;
}

.donut-center__label {
  font-size: var(--pm-text-xs);
  opacity: var(--pm-alpha-75);
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.donut-center__value {
  font-size: var(--pm-text-lg);
  font-weight: 700;
}

.legend-row {
  cursor: default;
  transition: background 0.15s ease;
}

.legend-row--active {
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
}

.legend-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
}

.legend--horizontal {
  max-width: 460px;
}

.legend-amount {
  min-width: 84px;
  text-align: right;
}
</style>
