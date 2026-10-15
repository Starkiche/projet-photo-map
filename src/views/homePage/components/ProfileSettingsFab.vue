<template>
  <!-- Bouton flottant "Paramètres" de son propre profil : même gabarit que ScrollToTopButton.vue
       (anneau 56px + bouton primary 44px), empilé juste au-dessus de lui — même position que le
       bouton de réglages d'un album (AlbumSettingsFab.vue). -->
  <div class="profile-settings-fab-wrapper">
    <svg class="profile-settings-fab-ring" width="56" height="56" viewBox="0 0 56 56">
      <circle class="profile-settings-fab-ring__circle" cx="28" cy="28" r="26" fill="none" stroke-width="3" />
    </svg>
    <v-btn
      :icon="mdiCog"
      class="profile-settings-fab"
      size="44"
      variant="elevated"
      color="primary"
      aria-label="Paramètres"
      title="Paramètres"
      :to="{ name: RouteName.SETTINGS }"
    />
  </div>
</template>

<script setup lang="ts">
import RouteName from '@/router/RouteName'
import { mdiCog } from '@mdi/js'
</script>

<style scoped>
/* 2e étage des boutons flottants, juste au-dessus de ScrollToTopButton (`--fab-bottom` +
   `--fab-step`, calculés par AppLayoutDefault.vue d'après les barres fixes du bas). */
.profile-settings-fab-wrapper {
  position: fixed !important;
  bottom: calc(var(--fab-bottom, 24px) + var(--fab-step, 66px));
  right: 16px;
  width: 56px;
  height: 56px;
  z-index: 1000;
}

.profile-settings-fab-ring {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

.profile-settings-fab-ring__circle {
  stroke: rgba(128, 128, 128, 0.25);
}

.profile-settings-fab {
  position: absolute;
  top: 6px;
  left: 6px;
}
</style>
