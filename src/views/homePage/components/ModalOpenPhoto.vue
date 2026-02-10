<template>
  <BaseDialog fullscreen transparent>
    <template #dialog-text>
      <div class="photo-viewer">
        <v-btn :icon="mdiChevronLeft" variant="text" class="nav-btn left" @click="previous" :disabled="!hasPrevious" />
        <div class="photo-content">
          <div class="photo-frame">
            <img v-if="currentPhoto?.type === 'image'" :src="currentPhoto?.full" class="photo-img" />
            <video v-else-if="currentPhoto?.type === 'video'" :src="currentPhoto?.full" class="photo-img" controls />
          </div>
          <div class="d-flex flex-column">
            <PhotoInfo :photo="currentPhoto" class="photo-info" />
          </div>
        </div>
        <v-btn :icon="mdiChevronRight" variant="text" class="nav-btn right" @click="next" :disabled="!hasNext" />
      </div>
    </template>
  </BaseDialog>
</template>

<script lang="ts" setup>
import BaseDialog from '@/components/ui-kit/containment/BaseDialog.vue'
import type { IPhoto } from '@/interfaces/Photo'
import { mdiChevronLeft, mdiChevronRight } from '@mdi/js'

import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import PhotoInfo from './PhotoInfo.vue'

interface IProps {
  photos: IPhoto[]
  index?: number
}
const props = defineProps<IProps>()
const currentIndex = ref<number>(props.index ?? 0)

const currentPhoto = computed(() => props.photos[currentIndex.value])

const hasPrevious = computed(() => currentIndex.value > 0)
const hasNext = computed(() => currentIndex.value < props.photos.length - 1)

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
  currentIndex.value += 1
}

const previous = () => {
  currentIndex.value -= 1
}

onMounted(() => window.addEventListener('keydown', onKeydown))
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown))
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
  align-items: stretch;
  gap: 24px;
}

.photo-frame {
  display: flex;
  padding: 12px;
  background: #111;
  border-radius: 6px;
}

.photo-img {
  max-width: 70vw;
  max-height: 80vh;
  object-fit: contain;
  display: block;
}

.photo-info {
  width: 500px; /* plus large */
  overflow: visible; /* plus de scroll */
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
</style>
