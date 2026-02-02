<template>
  <BaseDialog fullscreen transparent>
    <template #dialog-text>
      <div class="photo-viewer">
        <v-btn :icon="mdiChevronLeft" variant="text" class="nav-btn left" @click="previous" :disabled="!hasPrevious" />
        <v-img v-if="currentPhoto" :src="currentPhoto.full" contain class="photo-img" />
        <PhotoInfo v-if="currentPhoto" :photo="currentPhoto" class="photo-info" />
        <v-btn :icon="mdiChevronRight" variant="text" class="nav-btn right" @click="next" :disabled="!hasNext" />
      </div>
    </template>
  </BaseDialog>
</template>

<script lang="ts" setup>
import BaseDialog from '@/components/ui-kit/containment/BaseDialog.vue'
import type { IPhoto } from '@/services/photosService'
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
  if (e.key === 'ArrowRight') {
    next()
  }
  if (e.key === 'ArrowLeft') {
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

.photo-img {
  flex-shrink: 0;
  max-width: 70vw;
  height: 80vh;
}

.photo-info {
  max-width: 360px;
  height: 80vh;
  overflow-y: auto;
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
