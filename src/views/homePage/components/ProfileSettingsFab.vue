<template>
  <!-- Bouton flottant "Paramètres" de son propre profil : même gabarit que ScrollToTopButton.vue
       (bouton primary 52px, sans anneau), empilé juste au-dessus de lui — même position que le
       bouton de réglages d'un album (AlbumSettingsFab.vue). -->
  <div class="profile-settings-fab-wrapper">
    <v-btn
      :icon="mdiCog"
      class="profile-settings-fab"
      size="52"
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

.profile-settings-fab {
  position: absolute;
  top: 2px;
  left: 2px;
}
</style>
