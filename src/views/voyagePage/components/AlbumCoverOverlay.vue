<template>
  <!-- Même principe que la couverture du profil (HomeHero.vue) : sur mobile, un premier appui
       assombrit la photo et affiche le bouton au centre, un appui en dehors le masque ; sur
       ordinateur, icône seule en haut à droite. -->
  <!-- Mobile : appui sur la couverture = afficher / masquer ses actions (geste tactile). -->
  <!-- eslint-disable-next-line vuejs-accessibility/click-events-have-key-events, vuejs-accessibility/no-static-element-interactions -->
  <div v-if="mobile" class="album-cover-overlay" @click.stop="visible = !visible">
    <transition name="album-cover-fade">
      <div v-if="visible" class="album-cover-overlay__veil">
        <button
          type="button"
          class="album-cover-overlay__action"
          aria-label="Changer la couverture"
          @click.stop="openPicker"
        >
          <span class="album-cover-overlay__circle">
            <v-icon :icon="mdiCameraOutline" size="24" color="pmWhite" />
          </span>
        </button>
      </div>
    </transition>
  </div>
  <PmIconBtn :icon="mdiCameraOutline" label="Changer la couverture" variant="frost" v-else
   
   
   
    class="album-cover-overlay__desktop-btn"
   
   
    @click.stop="openPicker" />
</template>

<script setup lang="ts">
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import type { IPhoto } from '@/interfaces/IPhoto'
import type { IVoyage } from '@/views/voyagesPage/interfaces/IVoyage'
import useModalStore from '@/stores/modalStore'
import { mdiCameraOutline } from '@mdi/js'
import { ref } from 'vue'
import { useDisplay } from 'vuetify'
import ModalPickAlbumCover from './ModalPickAlbumCover.vue'

const props = defineProps<{ photos: IPhoto[]; folder: string; albumVisibility?: IVoyage['visibility'] }>()

const { mobile } = useDisplay()
const { open } = useModalStore()
const visible = ref(false)

const openPicker = () => {
  visible.value = false
  open({ component: ModalPickAlbumCover, componentProps: { photos: props.photos, folder: props.folder, albumVisibility: props.albumVisibility } })
}
</script>

<style scoped>
.album-cover-overlay {
  position: absolute;
  inset: 0;
  z-index: 2;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}

.album-cover-overlay__veil {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(var(--v-theme-pmBlack), var(--pm-alpha-60));
}

.album-cover-overlay__action {
  display: flex;
  padding: 0;
  border: none;
  background: none;
  appearance: none;
  -webkit-tap-highlight-color: transparent;
}

.album-cover-overlay__circle {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 52px;
  height: 52px;
  border-radius: 50%;
  border: 1.5px solid rgba(var(--v-theme-pmWhite), var(--pm-alpha-60));
  background: rgba(var(--v-theme-pmWhite), var(--pm-alpha-18));
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
  transition: transform 0.15s ease;
}

.album-cover-overlay__action:active .album-cover-overlay__circle {
  transform: scale(0.92);
}

.album-cover-overlay__desktop-btn {
  position: absolute;
  top: 10px;
  right: 10px;
  z-index: 2;
  color: white !important;
  background: rgba(var(--v-theme-pmBlack), var(--pm-alpha-50)) !important;
}

.album-cover-fade-enter-active,
.album-cover-fade-leave-active {
  transition: opacity 0.2s ease;
}

.album-cover-fade-enter-from,
.album-cover-fade-leave-to {
  opacity: 0;
}
</style>
