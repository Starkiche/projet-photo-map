<template>
  <!-- Bouton flottant « ? » : affiche les conseils de la page. Même gabarit que ScrollToTopButton.vue
       (anneau 56px + bouton primary 44px), empilé juste au-dessus de lui. -->
  <div class="help-tips-fab-wrapper">
    <svg class="help-tips-fab-ring" width="56" height="56" viewBox="0 0 56 56">
      <circle class="help-tips-fab-ring__circle" cx="28" cy="28" r="26" fill="none" stroke-width="3" />
    </svg>
    <v-btn :icon="mdiHelp" class="help-tips-fab" size="44" variant="elevated" color="primary" aria-label="Conseils" title="Conseils" @click="emit('click')" />
  </div>
</template>

<script setup lang="ts">
import { mdiHelp } from '@mdi/js'

const emit = defineEmits<{ click: [] }>()
</script>

<style scoped>
/* 2e étage des boutons flottants, juste au-dessus de ScrollToTopButton (`--fab-bottom` +
   `--fab-step`, calculés par AppLayoutDefault.vue d'après les barres fixes du bas). */
.help-tips-fab-wrapper {
  position: fixed !important;
  bottom: calc(var(--fab-bottom, 24px) + var(--fab-step, 66px));
  right: 16px;
  width: 56px;
  height: 56px;
  z-index: 1000;
}

.help-tips-fab-ring {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

.help-tips-fab-ring__circle {
  stroke: rgba(128, 128, 128, 0.25);
}

.help-tips-fab {
  position: absolute !important;
  top: 6px;
  left: 6px;
}
</style>
