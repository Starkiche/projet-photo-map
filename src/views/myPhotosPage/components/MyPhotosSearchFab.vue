<template>
  <!-- Bouton flottant « Rechercher » de « Toutes mes photos » : ouvre la recherche (personnes et
       tags, MyPhotosSearchPage.vue). Même gabarit que ScrollToTopButton.vue (rond de 52 px), fond
       primary, empilé juste au-dessus de lui. Masqué sur les résultats d'une recherche. -->
  <div class="search-fab-wrapper">
    <PmIconBtn
      :icon="mdiMagnify"
      label="Rechercher une personne ou un tag"
      size="xl"
      variant="solid"
      class="search-fab"
      :to="to"
    />
  </div>
</template>

<script setup lang="ts">
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import { mdiMagnify } from '@mdi/js'
import type { RouteLocationRaw } from 'vue-router'

defineProps<{ to: RouteLocationRaw }>()
</script>

<style scoped>
/* 2e étage des boutons flottants, juste au-dessus de ScrollToTopButton (`--fab-bottom` +
   `--fab-step`, calculés par AppLayoutDefault.vue d'après les barres fixes du bas). */
.search-fab-wrapper {
  position: fixed !important;
  bottom: calc(var(--fab-bottom, 24px) + var(--fab-step, 66px));
  right: 16px;
  width: 56px;
  height: 56px;
  z-index: 1000;
}

.search-fab {
  position: absolute !important;
  top: 2px;
  left: 2px;
  box-shadow: var(--pm-shadow-strong);
}
</style>
