<template>
  <!-- Bouton flottant « ? » : affiche les conseils de la page. Même gabarit que ScrollToTopButton.vue
       (bouton primary 52px, sans anneau), empilé juste au-dessus de lui. -->
  <div class="help-tips-fab-wrapper">
    <v-btn :icon="mdiHelp" class="help-tips-fab" size="52" variant="elevated" color="primary" aria-label="Conseils" title="Conseils" @click="emit('click')" />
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

.help-tips-fab {
  position: absolute !important;
  top: 2px;
  left: 2px;
}
</style>
