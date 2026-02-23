<template>
  <BaseDialog fullscreen transparent>
    <template #dialog-text>
      <div class="photo-viewer-globe">
        <div class="photo-content">
          <div class="photo-frame">
            <div class="photo-wrapper">
              <img
                v-if="photo?.type === 'image'"
                :src="photo?.full"
                :class="['photo-img', { 'photo-img-vertical': isPictureVertical(photo) }]"
              />
              <video v-else-if="photo?.type === 'video'" :src="photo?.full" class="photo-img" controls />
            </div>
          </div>
          <div class="d-flex flex-column">
            <PhotoInfo :photo="photo" :is-globe="true" class="photo-info" />
          </div>
        </div>
      </div>
    </template>
  </BaseDialog>
</template>

<script lang="ts" setup>
import BaseDialog from '@/components/ui-kit/containment/BaseDialog.vue'
import type { IPhoto } from '@/interfaces/IPhoto'
import { isPictureVertical } from '@/helpers/Photo.helper'
import { onBeforeUnmount, onMounted } from 'vue'
import PhotoInfo from '@/views/homePage/components/PhotoInfo.vue'

interface IProps {
  photo: IPhoto
}

defineProps<IProps>()

/* 🎹 navigation clavier */
const onKeydown = (e: KeyboardEvent) => {
  if (e.key === 'Escape') {
    // optionnel : fermer le dialog via emit
  }
}

onMounted(() => window.addEventListener('keydown', onKeydown))
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown))
</script>

<style scoped>
.photo-viewer-globe {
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
  flex-direction: column;
  padding: 12px;
  background: #111;
  border-radius: 6px;
  position: relative;
  flex: 1;
}

.photo-wrapper {
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  border-radius: 4px;
  flex: 1;
}

.photo-img {
  max-width: 70vw;
  max-height: 80vh;
  object-fit: contain;
  display: block;
}

.photo-img-vertical {
  max-width: 50vw !important;
  max-height: 90vh !important;
}

.photo-info {
  width: 500px;
  overflow: visible;
}
</style>
