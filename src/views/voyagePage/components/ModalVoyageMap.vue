<template>
  <BaseDialog fullscreen transparent>
    <template #dialog-text>
      <div class="voyage-map-modal">
        <button type="button" class="pm-btn-reset modal-close-btn" aria-label="Fermer" title="Fermer" @click="close()">
          <v-icon :icon="mdiClose" color="pmWhite" size="20" />
        </button>
        <PhotoMap
          :key="`map-consult-fullscreen`"
          :photos="props.photos"
          :height="mapHeight"
          thumbnails
          one-finger-drag
          :on-photo-click="props.onPhotoClick"
        />
      </div>
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
import BaseDialog from '@/components/ui-kit/containment/BaseDialog.vue'
import PhotoMap from '@/components/app/PhotoMap.vue'
import type { IPhoto } from '@/interfaces/IPhoto'
import useModalStore from '@/stores/modalStore'
import { mdiClose } from '@mdi/js'
import { computed } from 'vue'
import { useDisplay } from 'vuetify'

// `onPhotoClick` : ouverture d'une photo depuis une vignette (fournie par VoyageConsultActionBar.vue).
const props = defineProps<{ photos: IPhoto[]; onPhotoClick?: (photo: IPhoto, pile?: IPhoto[]) => void }>()

const { close } = useModalStore()
// Réactif au redimensionnement de la fenêtre (Vuetify) — PhotoMap n'accepte qu'une hauteur en px,
// pas de %, cf. son template (`height: ${props.height}px`).
const { height } = useDisplay()
const mapHeight = computed(() => height.value)
</script>

<style scoped>
.voyage-map-modal {
  position: relative;
  width: 100vw;
  height: 100vh;
}

/* Même bouton "verre" que ModalOpenPhoto.vue/ModalOpenPhotoGlobe.vue, pour rester cohérent avec le
   reste des modals plein écran de l'app. */
.modal-close-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  position: absolute;
  top: 16px;
  right: 16px;
  z-index: 1100;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: rgba(var(--v-theme-pmInk), var(--pm-alpha-60));
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  border: 1px solid rgba(var(--v-theme-pmWhite), var(--pm-alpha-18));
  box-shadow: var(--pm-shadow-strong);
  cursor: pointer;
  transition:
    background 0.15s ease,
    transform 0.15s ease;
}

.modal-close-btn:hover {
  background: rgba(var(--v-theme-pmInk), var(--pm-alpha-75));
  transform: scale(1.05);
}
</style>
