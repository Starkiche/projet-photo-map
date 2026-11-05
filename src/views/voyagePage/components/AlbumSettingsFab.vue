<template>
  <!-- Même gabarit que ScrollToTopButton.vue (bouton 52px, sans anneau), empilé juste au-dessus.
       Actions en arc vers le haut, libellés à gauche : ArcActionMenu.vue (partagé avec le bouton
       modifier d'une photo, PhotoInfo.vue). -->
  <div class="album-fab-wrapper">
    <ArcActionMenu :actions="actions" direction="up" :anchor-size="56">
      <template #activator="{ open, toggle }">
        <PmIconBtn :icon="open ? mdiClose : mdiCog" :label="open ? 'Fermer les réglages' : 'Réglages de l\'album'" size="xl" variant="solid" class="album-fab-btn"
          :class="{ 'album-fab-btn--open': open }"
         
         
         
         
          :aria-expanded="open"
          @click="toggle" />
      </template>
    </ArcActionMenu>
  </div>
</template>

<script setup lang="ts">
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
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

.album-fab-btn {
  position: absolute;
  top: 2px;
  left: 2px;
}

.album-fab-btn :deep(.v-icon) {
  transition: transform 0.3s ease;
}

.album-fab-btn--open :deep(.v-icon) {
  transform: rotate(90deg);
}
</style>
