<template>
  <!-- Même gabarit que ScrollToTopButton.vue (anneau 56px + bouton 44px), empilé juste au-dessus.
       Actions en arc vers le haut, libellés à gauche : ArcActionMenu.vue (partagé avec le bouton
       modifier d'une photo, PhotoInfo.vue). -->
  <div class="album-fab-wrapper">
    <ArcActionMenu :actions="actions" direction="up" :anchor-size="56">
      <template #activator="{ open, toggle }">
        <svg class="album-fab-ring" width="56" height="56" viewBox="0 0 56 56">
          <circle class="album-fab-ring__circle" cx="28" cy="28" r="26" fill="none" stroke-width="3" />
        </svg>
        <v-btn
          :icon="open ? mdiClose : mdiCog"
          class="album-fab-btn"
          :class="{ 'album-fab-btn--open': open }"
          size="44"
          variant="elevated"
          color="primary"
          :aria-label="open ? 'Fermer les réglages' : 'Réglages de l\'album'"
          :aria-expanded="open"
          @click="toggle"
        />
      </template>
    </ArcActionMenu>
  </div>
</template>

<script setup lang="ts">
import ArcActionMenu, { type IArcAction } from '@/components/app/ArcActionMenu.vue'
import { mdiClose, mdiCog } from '@mdi/js'

export type IAlbumSettingsAction = IArcAction

defineProps<{ actions: IAlbumSettingsAction[] }>()
</script>

<style scoped>
/* 2e étage des boutons flottants, juste au-dessus de ScrollToTopButton (`--fab-bottom` +
   `--fab-step`, calculés par AppLayoutDefault.vue d'après les barres fixes du bas). */
.album-fab-wrapper {
  position: fixed !important;
  bottom: calc(var(--fab-bottom, 24px) + var(--fab-step, 66px));
  right: 16px;
  width: 56px;
  height: 56px;
  z-index: 1000;
}

.album-fab-ring {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

.album-fab-ring__circle {
  stroke: rgba(128, 128, 128, 0.25);
}

.album-fab-btn {
  position: absolute;
  top: 6px;
  left: 6px;
}

.album-fab-btn :deep(.v-icon) {
  transition: transform 0.3s ease;
}

.album-fab-btn--open :deep(.v-icon) {
  transform: rotate(90deg);
}
</style>
