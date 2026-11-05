<template>
  <!-- Vidéo dans une grille de photos : pastille ▶ + durée, posée dans le coin de la vignette (le
       parent doit être en position relative). -->
  <span class="video-badge" aria-label="Vidéo">
    <v-icon :icon="mdiPlay" size="14" />
    <span v-if="label">{{ label }}</span>
  </span>
</template>

<script setup lang="ts">
import { mdiPlay } from '@mdi/js'
import { computed } from 'vue'

const props = defineProps<{ duration?: number }>()

const label = computed(() => {
  if (!props.duration) return ''
  const total = Math.round(props.duration)
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`
})
</script>

<style scoped>
.video-badge {
  position: absolute;
  right: 6px;
  bottom: 6px;
  z-index: 2;
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 2px 7px 2px 4px;
  border-radius: var(--pm-radius-pill);
  background: rgba(var(--v-theme-pmBlack), var(--pm-alpha-60));
  color: rgb(var(--v-theme-pmWhite));
  font-size: var(--pm-text-2xs);
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  pointer-events: none;
}
</style>
