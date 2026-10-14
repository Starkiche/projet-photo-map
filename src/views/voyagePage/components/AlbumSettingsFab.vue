<template>
  <!-- Même gabarit que ScrollToTopButton.vue (anneau 56px + bouton 44px), empilé juste au-dessus.
       Actions en arc vers le haut, libellés à gauche : ArcActionMenu.vue (partagé avec le bouton
       modifier d'une photo, PhotoInfo.vue). -->
  <div
    class="album-fab-wrapper"
    :style="{
      '--mobile-profile-tabs-offset': `${mobileProfileTabsOffset}px`,
      '--mobile-extra-offset': `${props.mobileExtraOffset}px`
    }"
  >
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
import { useMobileProfileTabsButtonOffset } from '@/composables/utils/useProfileNavItems'
import { mdiClose, mdiCog } from '@mdi/js'

export type IAlbumSettingsAction = IArcAction

// `mobileExtraOffset` : même rôle que dans ScrollToTopButton.vue (barre fixe propre à la page,
// au-dessus du bottom nav), pour rester empilé pile au-dessus de lui.
const props = withDefaults(defineProps<{ actions: IAlbumSettingsAction[]; mobileExtraOffset?: number }>(), {
  mobileExtraOffset: 0
})

const mobileProfileTabsOffset = useMobileProfileTabsButtonOffset()
</script>

<style scoped>
/* Position "raised" de HelpButton.vue : 66px (56 + 10 d'écart) au-dessus de ScrollToTopButton. */
.album-fab-wrapper {
  position: fixed !important;
  bottom: 96px;
  right: 16px;
  width: 56px;
  height: 56px;
  z-index: 1000;
}

@media (max-width: 1023px) {
  .album-fab-wrapper {
    bottom: calc(152px + var(--mobile-profile-tabs-offset, 0px) + var(--mobile-extra-offset, 0px));
  }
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
