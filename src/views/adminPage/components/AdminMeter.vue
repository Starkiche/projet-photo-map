<template>
  <!-- Barre d'usage d'une ressource limitée (valeur / limite, pourcentage, couleur selon le niveau). -->
  <div class="admin-meter">
    <div class="admin-meter__head">
      <span class="admin-meter__label">
        <v-icon v-if="icon" :icon="icon" size="16" />
        {{ label }}
      </span>
      <span class="admin-meter__value">
        <strong>{{ format(used) }}</strong> / {{ format(limit) }}
        <span class="admin-meter__percent" :class="`admin-meter__percent--${level}`">{{ percentLabel }}</span>
      </span>
    </div>
    <v-progress-linear :model-value="percent" :color="color" bg-color="surface-variant" rounded height="8" />
    <div v-if="hint" class="admin-meter__hint">{{ hint }}</div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { formatBytes, formatNumber, USAGE_COLORS, usageLevel } from '../adminFormat'

const props = withDefaults(
  defineProps<{ label: string; used: number | null; limit: number; kind?: 'bytes' | 'number'; icon?: string; hint?: string }>(),
  { kind: 'number' }
)

const percent = computed(() => (props.used === null ? 0 : Math.min(100, (props.used / props.limit) * 100)))
const level = computed(() => usageLevel(percent.value))
const color = computed(() => USAGE_COLORS[level.value])
const percentLabel = computed(() => (props.used === null ? '—' : `${percent.value < 10 ? percent.value.toFixed(1).replace('.', ',') : Math.round(percent.value)} %`))
const format = (n: number | null) => (props.kind === 'bytes' ? formatBytes(n) : formatNumber(n))
</script>

<style scoped>
.admin-meter {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.admin-meter__head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 4px 12px;
}

.admin-meter__label {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: var(--pm-text-md);
  font-weight: 700;
}

.admin-meter__value {
  font-size: var(--pm-text-sm);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.admin-meter__value strong {
  color: rgb(var(--v-theme-on-surface));
}

.admin-meter__percent {
  margin-left: 6px;
  padding: 1px 7px;
  border-radius: var(--pm-radius-pill);
  font-size: var(--pm-text-2xs);
  font-weight: 800;
}

.admin-meter__percent--ok {
  background: rgba(var(--v-theme-success), var(--pm-alpha-12));
  color: rgb(var(--v-theme-success));
}

.admin-meter__percent--watch {
  background: rgba(var(--v-theme-warning), var(--pm-alpha-18));
  color: rgb(var(--v-theme-warning));
}

.admin-meter__percent--critical {
  background: rgba(var(--v-theme-error), var(--pm-alpha-12));
  color: rgb(var(--v-theme-error));
}

.admin-meter__hint {
  font-size: var(--pm-text-xs);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
</style>
