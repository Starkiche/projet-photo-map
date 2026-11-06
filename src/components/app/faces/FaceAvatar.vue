<template>
  <!-- Visage découpé, en rond. `dashed` : proposition à confirmer ; `unknown` : pas encore identifié. -->
  <span
    class="face-avatar"
    :class="{ 'face-avatar--dashed': dashed, 'face-avatar--unknown': unknown }"
    :style="{ width: `${size}px`, height: `${size}px` }"
  >
    <img v-if="src" :src="src" alt="" draggable="false" />
    <v-icon v-else :icon="mdiAccountOutline" :size="size >= 48 ? 24 : 18" />
  </span>
</template>

<script setup lang="ts">
import { mdiAccountOutline } from '@mdi/js'

withDefaults(defineProps<{ src?: string | null; size?: number; dashed?: boolean; unknown?: boolean }>(), {
  src: null,
  size: 56,
  dashed: false,
  unknown: false
})
</script>

<style scoped>
/* Rond avec contour : aucune classe Vuetify pour le contour en pointillés d'une proposition. */
.face-avatar {
  position: relative;
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  border-radius: 50%;
  border: 2px solid rgb(var(--v-theme-primary));
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

.face-avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.face-avatar--dashed {
  border-style: dashed;
}

.face-avatar--unknown {
  border-color: rgba(var(--v-theme-on-surface), var(--pm-alpha-25));
}
</style>
