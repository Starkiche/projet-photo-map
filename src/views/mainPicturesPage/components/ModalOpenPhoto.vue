<template>
  <BaseDialog fullscreen transparent>
    <template #dialog-text>
      <!-- Layout mobile -->
      <div v-if="mobile" class="photo-viewer" @click.self="close()">
        <v-btn v-show="hasPrevious && !photoInfoOpen" :icon="mdiChevronLeft" variant="text" color="white" class="nav-btn left" @click="previous" />
        <Transition :name="isNavigating ? slideDirection : ''" mode="out-in">
          <div :key="currentIndex" class="mobile-photo-col">
            <div
              class="photo-wrapper"
              @touchstart.passive="handleTouchStart"
              @touchend.passive="handleTouchEnd"
            >
              <img
                :src="currentPhoto?.url || currentPhoto?.full"
                class="photo-img-mobile"
                :style="{ transform: `scale(${zoom}) translate(${offsetX}px, ${offsetY}px)` }"
              />
            </div>
          </div>
        </Transition>
        <div v-if="!props.hidePhotoInfo && !photoInfoOpen" class="mobile-swipe-hint" @click.stop="photoInfoOpen = true">
          <v-icon :icon="mdiChevronUp" color="white" size="20" />
          <span>Swipe vers le haut pour afficher les détails</span>
          <v-icon :icon="mdiChevronUp" color="white" size="20" />
        </div>
        <v-btn v-show="hasNext && !photoInfoOpen" :icon="mdiChevronRight" variant="text" color="white" class="nav-btn right" @click="next" />
        <div class="modal-close-btn modal-close-btn--mobile" @click="close()">
          <v-icon :icon="mdiClose" color="white" size="22" />
        </div>
        <Transition name="slide-up-sheet">
          <div v-if="photoInfoOpen" class="mobile-info-sheet"
            @touchstart.passive="handleSheetTouchStart"
            @touchend.passive="handleSheetTouchEnd"
          >
            <div class="sheet-handle-area" @click="photoInfoOpen = false">
              <div class="sheet-handle" />
            </div>
            <div class="sheet-swipe-hint" @click="photoInfoOpen = false">
              <v-icon :icon="mdiChevronDown" color="primary" size="20" />
              <span>Swipe vers le bas pour cacher les détails</span>
              <v-icon :icon="mdiChevronDown" color="primary" size="20" />
            </div>
            <div class="sheet-body">
              <PhotoInfo :photo="currentPhoto" :is-own-content="props.isOwnContent" :read-only="props.readOnly" />
            </div>
          </div>
        </Transition>
      </div>

      <!-- Layout desktop -->
      <div v-else class="photo-viewer" @click.self="closeOnMobile">
        <v-btn v-show="hasPrevious" :icon="mdiChevronLeft" variant="text" color="white" class="nav-btn left" @click="previous" />
        <Transition :name="isNavigating ? slideDirection : ''" mode="out-in">
          <div :key="currentIndex" class="photo-content">
            <div class="photo-frame" style="position: relative">
              <div
                class="photo-wrapper"
                @wheel.prevent="handleZoom"
                @mousedown="handleMouseDown"
                @mousemove="handleMouseMove"
                @mouseup="handleMouseUp"
                @mouseleave="handleMouseLeave"
              >
                <img
                  :src="currentPhoto?.url || currentPhoto?.full"
                  :class="['photo-img', { 'photo-img-vertical': isPictureVertical(currentPhoto) }]"
                  :style="{ transform: `scale(${zoom}) translate(${offsetX}px, ${offsetY}px)` }"
                />
              </div>
              <div class="modal-close-btn modal-close-btn--desktop" @click="close()">
                <v-icon :icon="mdiClose" color="white" size="22" />
              </div>
            </div>
            <div v-if="!props.singlePicture && !props.hidePhotoInfo" class="d-flex flex-column">
              <PhotoInfo :photo="currentPhoto" :is-own-content="props.isOwnContent" :read-only="props.readOnly" class="photo-info" />
            </div>
          </div>
        </Transition>
        <v-btn v-show="hasNext" :icon="mdiChevronRight" variant="text" color="white" class="nav-btn right" @click="next" />
      </div>
    </template>
  </BaseDialog>
</template>

<script lang="ts" setup>
import BaseDialog from '@/components/ui-kit/containment/BaseDialog.vue'
import type { IPhoto } from '@/interfaces/IPhoto'
import { isPictureVertical } from '@/helpers/Photo.helper'
import { mdiChevronDown, mdiChevronLeft, mdiChevronRight, mdiChevronUp, mdiClose } from '@mdi/js'

import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useDisplay } from 'vuetify'
import PhotoInfo from './PhotoInfo.vue'
import useModalStore from '@/stores/modalStore'

const { mobile } = useDisplay()
const { close } = useModalStore()

const closeOnMobile = () => {
  if (mobile.value) {
    close()
  }
}

interface IProps {
  photos: IPhoto[]
  title?: string
  singlePicture?: boolean
  hidePhotoInfo?: boolean
  startIndex?: number
  isOwnContent?: boolean
  readOnly?: boolean
}
const props = withDefaults(defineProps<IProps>(), { startIndex: 0 })
const photoInfoOpen = ref(false)
const zoom = ref<number>(1)
const offsetX = ref<number>(0)
const offsetY = ref<number>(0)
const isDragging = ref<boolean>(false)
const dragStart = ref<{ x: number; y: number }>({ x: 0, y: 0 })

const currentIndex = ref<number>(props.startIndex)
const currentPhoto = ref<IPhoto>()

const hasPrevious = computed(() => !props.singlePicture && currentIndex.value > 0)
const hasNext = computed(() => !props.singlePicture && currentIndex.value < props.photos.length - 1)
const slideDirection = ref<'slide-next' | 'slide-prev'>('slide-next')
const isNavigating = ref(false)

/* 🎹 navigation clavier */
const onKeydown = (e: KeyboardEvent) => {
  if (!props.singlePicture && e.key === 'ArrowRight' && hasNext.value) {
    next()
  }
  if (!props.singlePicture && e.key === 'ArrowLeft' && hasPrevious.value) {
    previous()
  }
  if (e.key === 'Escape') {
    // optionnel : fermer le dialog via emit
  }
}

const next = () => {
  isNavigating.value = true
  slideDirection.value = 'slide-next'
  currentIndex.value += 1
}

const previous = () => {
  isNavigating.value = true
  slideDirection.value = 'slide-prev'
  currentIndex.value -= 1
}

const handleZoom = (e: WheelEvent) => {
  const delta = e.deltaY > 0 ? -0.1 : 0.1
  const newZoom = zoom.value + delta
  if (newZoom >= 1 && newZoom <= 3) {
    zoom.value = newZoom
  }
}

const handleMouseDown = (e: MouseEvent) => {
  if (zoom.value > 1) {
    isDragging.value = true
    dragStart.value = { x: e.clientX, y: e.clientY }
  }
}

const clampOffset = (offset: number, maxOffset: number) => {
  return Math.max(-maxOffset, Math.min(maxOffset, offset))
}

const handleMouseMove = (e: MouseEvent) => {
  if (!isDragging.value || zoom.value <= 1) {
    return
  }
  const deltaX = e.clientX - dragStart.value.x
  const deltaY = e.clientY - dragStart.value.y
  const maxOffsetX = (window.innerWidth * 0.7 * (zoom.value - 1)) / 2
  const maxOffsetY = (window.innerHeight * 0.8 * (zoom.value - 1)) / 2
  offsetX.value = clampOffset(offsetX.value + deltaX, maxOffsetX)
  offsetY.value = clampOffset(offsetY.value + deltaY, maxOffsetY)
  dragStart.value = { x: e.clientX, y: e.clientY }
}

const handleMouseUp = () => {
  isDragging.value = false
}

const handleMouseLeave = () => {
  isDragging.value = false
}

/* 👆 navigation tactile */
const touchStartX = ref<number>(0)
const touchStartY = ref<number>(0)
const sheetTouchStartY = ref<number>(0)
const isMultiTouch = ref<boolean>(false)

const handleTouchStart = (e: TouchEvent) => {
  if (e.touches.length > 1) {
    isMultiTouch.value = true
    return
  }
  isMultiTouch.value = false
  touchStartX.value = e.touches[0]?.clientX ?? 0
  touchStartY.value = e.touches[0]?.clientY ?? 0
}

const handleTouchEnd = (e: TouchEvent) => {
  if (photoInfoOpen.value) return
  if (isMultiTouch.value) {
    isMultiTouch.value = false
    return
  }
  if (zoom.value > 1) return
  const touch = e.changedTouches[0]
  if (!touch) return
  const deltaX = touch.clientX - touchStartX.value
  const deltaY = touch.clientY - touchStartY.value
  const absX = Math.abs(deltaX)
  const absY = Math.abs(deltaY)

  if (absY > absX && absY > 50) {
    if (deltaY < -50 && !photoInfoOpen.value && !props.hidePhotoInfo) {
      photoInfoOpen.value = true
    }
  } else {
    if (!props.singlePicture && deltaX < -50 && hasNext.value) next()
    else if (!props.singlePicture && deltaX > 50 && hasPrevious.value) previous()
  }
}

const handleSheetTouchStart = (e: TouchEvent) => {
  sheetTouchStartY.value = e.touches[0]?.clientY ?? 0
}

const handleSheetTouchEnd = (e: TouchEvent) => {
  const deltaY = (e.changedTouches[0]?.clientY ?? 0) - sheetTouchStartY.value
  if (deltaY > 60) photoInfoOpen.value = false
}

watch(
  () => currentIndex.value,
  () => {
    zoom.value = 1
    offsetX.value = 0
    offsetY.value = 0
    isDragging.value = false
    currentPhoto.value = props.photos[currentIndex.value]
    photoInfoOpen.value = false
  }
)

onMounted(() => {
  window.addEventListener('keydown', onKeydown)
  const byTitle = props.title ? props.photos.findIndex((photo) => photo.title === props.title) : -1
  currentIndex.value = byTitle >= 0 ? byTitle : props.startIndex ?? 0
  currentPhoto.value = props.photos[currentIndex.value] ?? props.photos[0]
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
})
</script>

<style scoped>
/* Bouton "verre" (fond translucide + flou) partagé mobile/desktop — remplace l'ancien mélange
   cercle blanc (mobile) / cercle rouge plein (desktop), incohérent entre les deux et jugé banal. */
.modal-close-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: rgba(20, 20, 20, 0.55);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  border: 1px solid rgba(255, 255, 255, 0.15);
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.35);
  cursor: pointer;
  transition: background 0.15s ease, transform 0.15s ease;
}

.modal-close-btn:hover {
  background: rgba(20, 20, 20, 0.75);
  transform: scale(1.05);
}

.modal-close-btn--mobile {
  position: absolute;
  top: 16px;
  right: 16px;
  z-index: 20;
}

.modal-close-btn--desktop {
  position: absolute;
  top: 12px;
  right: 12px;
  z-index: 10;
}

.mobile-photo-col {
  display: flex;
  flex-direction: column;
  align-items: center;
}

/* Overlay fixe (plus un élément du flux sous la photo) : sur une photo très haute (portrait,
   proche des 100vh de .photo-img-mobile), le flux normal poussait ce texte sous la photo, donc
   hors de l'écran puisque .photo-viewer ne scrolle pas. Un `position: fixed` en bas de l'écran le
   garde toujours visible, avec un fond + une légère animation pour le mettre en avant. */
.mobile-swipe-hint {
  position: fixed;
  left: 50%;
  bottom: max(20px, env(safe-area-inset-bottom));
  transform: translateX(-50%);
  z-index: 15;
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 6px;
  padding: 8px 16px;
  border-radius: 999px;
  background: rgba(0, 0, 0, 0.55);
  backdrop-filter: blur(4px);
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.4);
  cursor: pointer;
  animation: swipe-hint-bounce 1.8s ease-in-out infinite;
  span {
    color: white;
    font-size: 0.75rem;
    font-weight: 700;
    white-space: nowrap;
  }
}

@keyframes swipe-hint-bounce {
  0%,
  100% {
    transform: translateX(-50%) translateY(0);
  }
  50% {
    transform: translateX(-50%) translateY(-6px);
  }
}

.sheet-swipe-hint {
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 4px 0 8px;
  cursor: pointer;
  span {
    color: rgba(0, 0, 0, 0.45);
    font-size: 0.75rem;
    font-weight: 700;
    white-space: nowrap;
  }
}

.mobile-info-sheet {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  z-index: 30;
  background: white;
  border-radius: 16px 16px 0 0;
  max-height: 75vh;
  display: flex;
  flex-direction: column;
  box-shadow: 0 -4px 24px rgba(0, 0, 0, 0.2);
}

.sheet-handle-area {
  flex-shrink: 0;
  padding: 10px 0 6px;
  display: flex;
  justify-content: center;
  cursor: pointer;
}

.sheet-handle {
  width: 40px;
  height: 4px;
  background: rgba(0, 0, 0, 0.2);
  border-radius: 2px;
}

.sheet-body {
  flex: 1;
  overflow-y: auto;
  scrollbar-width: thin;
  padding-bottom: 24px;
}

.slide-up-sheet-enter-active,
.slide-up-sheet-leave-active {
  transition: transform 0.3s cubic-bezier(0.4, 0, 0.2, 1);
}
.slide-up-sheet-enter-from,
.slide-up-sheet-leave-to {
  transform: translateY(100%);
}

.photo-viewer {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0px;
  width: 100vw;
  height: 100vh;
}

.photo-content {
  display: flex;
  /* stretch (plutôt que center) : le panneau d'infos (.photo-info) est ainsi étiré à la même
     hauteur que .photo-frame (déterminée par la photo elle-même), pour que la colonne
     détails+commentaires occupe toute la hauteur de la photo plutôt que de rester centrée avec
     de l'espace vide au-dessus/en-dessous. `max-height` est indispensable ici : sans elle, la
     hauteur "auto" de la ligne flex se cale sur le contenu le plus haut des deux enfants — avec
     beaucoup de commentaires, .photo-info devient plus haut que la photo, et `stretch` étire alors
     .photo-frame (donc la photo) pour l'égaler, au lieu de plafonner .photo-info à la hauteur de
     la photo comme voulu. En bornant explicitement la ligne à 80vh (même plafond que .photo-img),
     .photo-frame retrouve sa hauteur naturelle (l'image) et .photo-info est étiré pour l'égaler,
     avec son propre scroll interne (.photo-info-scroll) qui absorbe le surplus. */
  align-items: stretch;
  gap: 24px;
  max-height: 80vh;
}

/* Plus de cadre coloré plein (jugé banal) : la photo flotte directement sur le fond sombre du
   modal, mise en valeur par une ombre douce sur .photo-wrapper ci-dessous plutôt qu'une bordure. */
.photo-frame {
  display: flex;
  flex-direction: column;
  position: relative;
  max-height: 80vh;
}

.photo-wrapper {
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  border-radius: 12px;
  cursor: grab;
  box-shadow: 0 12px 48px rgba(0, 0, 0, 0.45);
}

.photo-wrapper:active {
  cursor: grabbing;
}

.photo-img {
  /* Plafonnée par l'espace réellement disponible (largeur du panneau d'infos + marges/gap
     soustraits) plutôt que par un simple 70vw fixe : sur une photo horizontale, 70vw + le
     panneau (jusqu'à 760px) dépassaient les 100vw de l'écran sur beaucoup de résolutions. Le
     panneau garde ainsi toujours sa largeur confortable, l'image ne rétrécit que sur les photos
     les plus larges — là où sans ce calcul elle aurait de toute façon fait déborder l'écran.
     `max()` en garde-fou : évite une largeur d'image absurde/négative si jamais le panneau
     venait à consommer presque tout l'espace disponible. */
  max-width: max(280px, calc(100vw - clamp(480px, 34vw, 760px) - 48px));
  max-height: 80vh;
  object-fit: contain;
  display: block;
  transition: transform 0.15s ease-in-out;
  cursor: grab;
}

.photo-img:active {
  cursor: grabbing;
}

.photo-img-vertical {
  max-width: 50vw !important;
  max-height: 90vh !important;
}

.photo-img-mobile {
  max-width: 100vw !important;
  max-height: 100vh !important;
  width: auto;
  height: auto;
  object-fit: contain;
}

.photo-frame--fullscreen {
  background: transparent !important;
  padding: 0 !important;
  border-radius: 0 !important;
}

.photo-info {
  width: clamp(480px, 34vw, 760px);
  height: 100%;
  flex-shrink: 0;
  overflow: visible;
}

@media (max-width: 1400px) {
  .photo-img {
    max-width: max(280px, calc(100vw - 420px - 48px));
  }

  .photo-info {
    width: 420px;
  }
}

/* Même traitement "verre" que .modal-close-btn (fond translucide + flou) : ces flèches n'avaient
   jusque-là aucun fond, juste une icône flottant sur le fond sombre — peu visible, aucune
   affordance de bouton cliquable. */
.nav-btn {
  position: fixed;
  top: 50%;
  transform: translateY(-50%);
  z-index: 10;
  background: rgba(20, 20, 20, 0.55) !important;
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  border: 1px solid rgba(255, 255, 255, 0.15);
}

.nav-btn:hover {
  background: rgba(20, 20, 20, 0.75) !important;
}

.nav-btn.left {
  left: 16px;
}

.nav-btn.right {
  right: 16px;
}

.slide-next-enter-active,
.slide-next-leave-active,
.slide-prev-enter-active,
.slide-prev-leave-active {
  transition:
    transform 0.2s ease,
    opacity 0.2s ease;
}

.slide-next-enter-from {
  opacity: 0;
  transform: translateX(60px);
}

.slide-next-leave-to {
  opacity: 0;
  transform: translateX(-60px);
}

.slide-prev-enter-from {
  opacity: 0;
  transform: translateX(-60px);
}

.slide-prev-leave-to {
  opacity: 0;
  transform: translateX(60px);
}
</style>
