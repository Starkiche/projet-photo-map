<template>
  <BaseDialog>
    <template #dialog-title>
      <v-btn :icon="mdiChevronLeft" class="position-absolute left-0 z-10" @click="previous" />
      <v-btn :icon="mdiChevronRight" class="position-absolute right-0 z-10" @click="next" />
      <BaseTypography :variant="ITypographyVariant.body2" :text="currentPhoto?.title" class="font-weight-semiBold" />
    </template>

    <template #dialog-text>
      <div class="d-flex flex-row">
        <v-img
          v-if="currentPhoto"
          :src="currentPhoto?.full"
          :width="currentPhoto?.largeurPX / 5"
          :height="currentPhoto?.longueurPX / (isPictureVertical(currentPhoto) ? 6 : 5)"
        />
        <BaseTypography v-else :variant="ITypographyVariant.body2" text="Pas de photo" class="font-weight-semiBold" />
        <PhotoInfo :photo="currentPhoto" />
      </div>
    </template>

    <template #dialog-actions> </template>
  </BaseDialog>
</template>

<script lang="ts" setup>
import BaseDialog from '@/components/ui-kit/containment/BaseDialog.vue'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { isPictureVertical } from '@/helpers/Photo.helper'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import type { IPhoto } from '@/services/photosService'
import { mdiChevronLeft, mdiChevronRight } from '@mdi/js'

import { computed, ref } from 'vue'
import PhotoInfo from './PhotoInfo.vue'

interface IProps {
  photos: IPhoto[]
  index?: number
}
const props = defineProps<IProps>()
const currentIndex = ref<number>(props.index ?? 0)
console.log('🚀 ~ currentIndex:', currentIndex.value)

const currentPhoto = computed(() => props.photos[currentIndex.value])
console.log('🚀 ~ currentPhoto:', currentPhoto.value)

const next = () => {
  currentIndex.value += 1
}

const previous = () => {
  currentIndex.value -= 1
}
</script>
