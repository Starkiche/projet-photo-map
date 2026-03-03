<template>
  <BaseDialog fullscreen transparent>
    <template #dialog-text>
      <!-- Mobile : photo uniquement -->
      <div v-if="mobile" class="photo-viewer-mobile">
        <img
          v-if="photo?.type === 'image'"
          :src="photo?.full"
          :class="['photo-img', { 'photo-img-vertical': isPictureVertical(photo) }]"
        />
        <video v-else-if="photo?.type === 'video'" :src="photo?.full" class="photo-img" controls />
      </div>

      <!-- Desktop : photo + PhotoInfo (bouton voyage uniquement) -->
      <div v-else class="photo-viewer-desktop">
        <div class="photo-frame">
          <img
            v-if="photo?.type === 'image'"
            :src="photo?.full"
            :class="['photo-img', { 'photo-img-vertical': isPictureVertical(photo) }]"
          />
          <video v-else-if="photo?.type === 'video'" :src="photo?.full" class="photo-img" controls />
        </div>
        <PhotoInfo :photo="photo" :is-globe="true" class="photo-info" />
      </div>
    </template>
  </BaseDialog>
</template>

<script lang="ts" setup>
import BaseDialog from '@/components/ui-kit/containment/BaseDialog.vue'
import type { IPhoto } from '@/interfaces/IPhoto'
import { isPictureVertical } from '@/helpers/Photo.helper'
import { useDisplay } from 'vuetify'
import PhotoInfo from '@/views/homePage/components/PhotoInfo.vue'

interface IProps {
  photo: IPhoto
}

defineProps<IProps>()

const { mobile } = useDisplay()
</script>

<style scoped>
/* Mobile */
.photo-viewer-mobile {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100vw;
  height: 100vh;
}

/* Desktop */
.photo-viewer-desktop {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 24px;
  width: 100vw;
  height: 100vh;
  padding: 16px;
  box-sizing: border-box;
}

.photo-frame {
  display: flex;
  align-items: center;
  justify-content: center;
}

.photo-img {
  max-width: 70vw;
  max-height: 85vh;
  object-fit: contain;
  display: block;
  border-radius: 4px;
}

.photo-img-vertical {
  max-width: 50vw;
  max-height: 90vh;
}

.photo-info {
  width: 300px;
  flex-shrink: 0;
}
</style>
