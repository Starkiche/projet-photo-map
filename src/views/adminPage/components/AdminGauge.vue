<template>
  <!-- Jauge circulaire d'une ressource limitée : pourcentage au centre, valeur / limite dessous,
       couleur selon le niveau (OK, à surveiller, critique). -->
  <div class="admin-gauge">
    <v-progress-circular :model-value="percent" :size="size" :width="Math.round(size / 10)" :color="color" bg-color="surface-variant">
      <div class="admin-gauge__center">
        <span class="admin-gauge__percent">{{ percentLabel }}</span>
        <span class="admin-gauge__unit">utilisés</span>
      </div>
    </v-progress-circular>
    <div class="admin-gauge__label">{{ label }}</div>
    <div class="admin-gauge__value">
      <strong>{{ format(used) }}</strong> / {{ format(limit) }}
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { formatBytes, formatNumber, USAGE_COLORS, usageLevel } from '../adminFormat'

const props = withDefaults(
  defineProps<{ label: string; used: number | null; limit: number; kind?: 'bytes' | 'number'; size?: number }>(),
  { kind: 'bytes', size: 120 }
)

const percent = computed(() => (props.used === null ? 0 : Math.min(100, (props.used / props.limit) * 100)))
const percentLabel = computed(() => (props.used === null ? '—' : `${percent.value < 10 ? percent.value.toFixed(1).replace('.', ',') : Math.round(percent.value)} %`))
const color = computed(() => USAGE_COLORS[usageLevel(percent.value)])
const format = (n: number | null) => (props.kind === 'bytes' ? formatBytes(n) : formatNumber(n))
</script>

<style scoped>
.admin-gauge {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  text-align: center;
}

.admin-gauge__center {
  display: flex;
  flex-direction: column;
  align-items: center;
  line-height: 1.1;
}

.admin-gauge__percent {
  font-size: var(--pm-text-2xl);
  font-weight: 800;
  color: rgb(var(--v-theme-on-surface));
}

.admin-gauge__unit {
  font-size: var(--pm-text-2xs);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.admin-gauge__label {
  margin-top: 4px;
  font-size: var(--pm-text-sm);
  font-weight: 700;
}

.admin-gauge__value {
  font-size: var(--pm-text-sm);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.admin-gauge__value strong {
  color: rgb(var(--v-theme-on-surface));
}
</style>
