<template>
  <BaseDialog fullscreen transparent>
    <template #dialog-text>
      <div class="photo-viewer" @click.self="closeOnMobile">
        <v-btn v-show="hasPrevious" :icon="mdiChevronLeft" variant="text" class="nav-btn left" @click="previous" />
        <Transition :name="slideDirection" mode="out-in">
          <div :key="currentIndex" class="photo-content">
            <div :class="['photo-frame', { 'photo-frame--fullscreen': mobile }]">
              <div
                class="photo-wrapper"
                @wheel.prevent="handleZoom"
                @mousedown="handleMouseDown"
                @mousemove="handleMouseMove"
                @mouseup="handleMouseUp"
                @mouseleave="handleMouseLeave"
                @touchstart.passive="handleTouchStart"
                @touchend.passive="handleTouchEnd"
              >
                <img
                  v-if="currentPhoto?.type === 'image'"
                  :src="currentPhoto?.full"
                  :class="[
                    'photo-img',
                    { 'photo-img-vertical': !mobile && isPictureVertical(currentPhoto), 'photo-img-mobile': mobile }
                  ]"
                  :style="{ transform: `scale(${zoom}) translate(${offsetX}px, ${offsetY}px)` }"
                />
                <video v-else-if="currentPhoto?.type === 'video'" :src="currentPhoto?.full" class="photo-img" controls />
              </div>
              <div v-if="!mobile" class="zoom-controls">
                <v-btn size="small" @click="zoomOut" :disabled="zoom <= 1">−</v-btn>
                <span class="zoom-level">{{ (zoom * 100).toFixed(0) }}%</span>
                <v-btn size="small" @click="zoomIn" :disabled="zoom >= 3">+</v-btn>
              </div>
            </div>
            <div v-if="!mobile" class="d-flex flex-column">
              <PhotoInfo :photo="currentPhoto" class="photo-info" />
            </div>
          </div>
        </Transition>
        <v-btn v-show="hasNext" :icon="mdiChevronRight" variant="text" class="nav-btn right" @click="next" />
        <div
          v-if="mobile"
          class="d-flex align-center justify-center bg-white rounded-circle elevation-2 close-btn"
          @click="close()"
        >
          <v-icon :icon="mdiClose" color="red" size="24" />
        </div>
      </div>
    </template>
  </BaseDialog>
</template>

<script lang="ts" setup>
import BaseDialog from '@/components/ui-kit/containment/BaseDialog.vue'
import type { IPhoto } from '@/interfaces/IPhoto'
import { isPictureVertical } from '@/helpers/Photo.helper'
import { mdiChevronLeft, mdiChevronRight, mdiClose } from '@mdi/js'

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
}
const props = withDefaults(defineProps<IProps>(), {})
const zoom = ref<number>(1)
const offsetX = ref<number>(0)
const offsetY = ref<number>(0)
const isDragging = ref<boolean>(false)
const dragStart = ref<{ x: number; y: number }>({ x: 0, y: 0 })

const currentIndex = ref<number>(0)
const currentPhoto = ref<IPhoto>()

const hasPrevious = computed(() => currentIndex.value > 0)
const hasNext = computed(() => currentIndex.value < props.photos.length - 1)
const slideDirection = ref<'slide-next' | 'slide-prev'>('slide-next')

/* 🎹 navigation clavier */
const onKeydown = (e: KeyboardEvent) => {
  if (e.key === 'ArrowRight' && hasNext.value) {
    next()
  }
  if (e.key === 'ArrowLeft' && hasPrevious.value) {
    previous()
  }
  if (e.key === 'Escape') {
    // optionnel : fermer le dialog via emit
  }
}

const next = () => {
  slideDirection.value = 'slide-next'
  currentIndex.value += 1
}

const previous = () => {
  slideDirection.value = 'slide-prev'
  currentIndex.value -= 1
}

const zoomIn = () => {
  if (zoom.value < 3) {
    zoom.value += 0.2
  }
}

const zoomOut = () => {
  if (zoom.value > 1) {
    zoom.value -= 0.2
  }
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

  // Calculer les limites basées sur le zoom
  const maxOffsetX = (window.innerWidth * 0.7 * (zoom.value - 1)) / 2 // 70vw est la max-width
  const maxOffsetY = (window.innerHeight * 0.8 * (zoom.value - 1)) / 2 // 80vh est la max-height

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

const handleTouchStart = (e: TouchEvent) => {
  touchStartX.value = e.touches[0] ? e.touches[0].clientX : 0
}

const handleTouchEnd = (e: TouchEvent) => {
  if (zoom.value > 1) {
    return
  }
  const deltaX = e.changedTouches[0] ? e.changedTouches[0].clientX - touchStartX.value : touchStartX.value
  if (deltaX < -50 && hasNext.value) {
    next()
  } else if (deltaX > 50 && hasPrevious.value) {
    previous()
  }
}

// Réinitialiser le zoom et les offsets quand on change de photo
watch(
  () => currentIndex.value,
  () => {
    zoom.value = 1
    offsetX.value = 0
    offsetY.value = 0
    isDragging.value = false
    currentPhoto.value = props.photos[currentIndex.value]
  }
)

onMounted(() => {
  window.addEventListener('keydown', onKeydown)
  currentIndex.value = props.photos.findIndex((photo) => photo.title === props.title)
  if (currentIndex.value) {
    currentPhoto.value = props.photos[currentIndex.value]
  } else {
    currentPhoto.value = props.photos[0]
  }
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
})
</script>

<style scoped>
.photo-viewer {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0px;
  width: 100vw;
  height: 100vh;
}

.photo-content {
  display: flex;
  align-items: center;
  gap: 24px;
}

.photo-frame {
  display: flex;
  flex-direction: column;
  padding: 12px;
  background: #111;
  border-radius: 6px;
  position: relative;
}

.photo-wrapper {
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  border-radius: 4px;
  cursor: grab;
}

.photo-wrapper:active {
  cursor: grabbing;
}

.photo-img {
  max-width: 70vw;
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

.zoom-controls {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  margin-top: 12px;
  padding: 8px;
  background: rgba(255, 255, 255, 0.05);
  border-radius: 4px;
}

.zoom-level {
  min-width: 60px;
  text-align: center;
  color: #fff;
  font-size: 14px;
}

.photo-info {
  width: clamp(300px, 20vw, 600px);
  flex-shrink: 0;
  overflow: visible;
}

@media (max-width: 1400px) {
  .photo-img {
    max-width: 55vw;
  }

  .photo-info {
    width: 260px;
  }
}

.nav-btn {
  position: fixed;
  top: 50%;
  transform: translateY(-50%);
  z-index: 10;
}

.nav-btn.left {
  left: 16px;
}

.nav-btn.right {
  right: 16px;
}

.close-btn {
  position: fixed;
  top: 16px;
  right: 16px;
  z-index: 10;
  width: 40px;
  height: 40px;
  cursor: pointer;
}

.slide-next-enter-active,
.slide-next-leave-active,
.slide-prev-enter-active,
.slide-prev-leave-active {
  transition: transform 0.2s ease, opacity 0.2s ease;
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
