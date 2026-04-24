<template>
  <div class="px-5">
    <div class="d-flex flex-column text-center my-12">
      <BaseTypography
        class="text-black300 font-weight-bold"
        text="Martin Couderc"
        :variant="ITypographyVariant.body1"
      />
      <BaseTypography
        class="text-black300 font-weight-bold"
        text="Photographe en voyage"
        :variant="ITypographyVariant.body2"
      />
    </div>
    <v-container fluid class="pa-0 ma-0">
      <BaseTypography
        class="text-black300 text-center font-weight-bold my-5"
        text="Photos à la une"
        :variant="ITypographyVariant.h1"
      />
      <div class="masonry-container">
        <v-card v-for="photo in photos" :key="photo.title" color="transparent" class="masonry-item">
          <div :style="{ maxWidth: getPhotoWidthFromSizeLevel(photo) + 'px', margin: '0 auto' }">
            <v-img
              @click="openPhoto(photo)"
              class="cursor-pointer"
              :src="photo.url || photo.full"
              :alt="photo.title"
              cover
              eager
              @load="onImageSettled"
              @error="onImageSettled"
            >
              <template v-slot:placeholder>
                <div class="d-flex align-center justify-center fill-height">
                  <v-progress-circular color="grey-lighten-4" indeterminate></v-progress-circular>
                </div>
              </template>
            </v-img>
          </div>
        </v-card>
      </div>
    </v-container>
  </div>
  <v-btn :icon="mdiChevronUp" class="scroll-to-top" color="primary" variant="elevated" @click="scrollToTop()" />
</template>

<script setup lang="ts">
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { useGetHomePagePhotos } from '@/composables/photos/useGetHomePagePhotos'
import { getPhotoWidthFromSizeLevel } from '@/helpers/Photo.helper'
import type { IPhoto } from '@/interfaces/IPhoto'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import useModalStore from '@/stores/modalStore'
import { useLoaderStore } from '@/stores/loaderStore'
import { onMounted, onUnmounted, ref } from 'vue'
import ModalOpenPhoto from './components/ModalOpenPhoto.vue'
import { mdiChevronUp } from '@mdi/js'

const photos = ref<IPhoto[]>([])
const modalStore = useModalStore()
const loaderStore = useLoaderStore()
const { getHomePagePhotos } = useGetHomePagePhotos()

const settledCount = ref(0)
let loaderTimeout: ReturnType<typeof setTimeout> | null = null

const onImageSettled = () => {
  settledCount.value++
  if (settledCount.value >= photos.value.length) {
    if (loaderTimeout) clearTimeout(loaderTimeout)
    loaderStore.hide()
  }
}

const openPhoto = (photo: IPhoto) => {
  modalStore.open({
    component: ModalOpenPhoto,
    componentProps: {
      photos: photos.value,
      title: photo.title
    }
  })
}

const shuffleArray = <T,>(array: T[]): T[] => {
  const shuffled = [...array]
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    const temp = shuffled[i]!
    shuffled[i] = shuffled[j]!
    shuffled[j] = temp
  }
  return shuffled
}

const scrollToTop = () => {
  const main = document.getElementById('main')
  if (main) {
    main.scrollTo({ top: 0, behavior: 'smooth' })
  }
}

onMounted(async () => {
  loaderStore.show()
  const homePagePhotos = await getHomePagePhotos()
  photos.value = shuffleArray(homePagePhotos)

  if (!photos.value.length) {
    loaderStore.hide()
    return
  }

  // Timeout de sécurité : cacher le loader au bout de 10s quoi qu'il arrive
  loaderTimeout = setTimeout(() => loaderStore.hide(), 10_000)
})

onUnmounted(() => {
  if (loaderTimeout) {
    clearTimeout(loaderTimeout)
  }
})
</script>

<style>
.v-card-title {
  width: 100%;
  text-align: center;
  justify-content: center;
  padding: 0.5rem 0;
}

.masonry-container {
  column-count: 3;
  column-gap: 20px;
  padding: 0 20px;
  margin-bottom: 2%;
}

.masonry-item {
  break-inside: avoid;
  margin-bottom: 20px;
}

@media (max-width: 1200px) {
  .masonry-container {
    column-count: 2;
  }
}

@media (max-width: 600px) {
  .masonry-container {
    column-count: 1;
  }
}

.scroll-to-top {
  position: fixed !important;
  bottom: 30px !important;
  right: 30px !important;
  z-index: 1000 !important;
}

@media (max-width: 959px) {
  .scroll-to-top {
    bottom: 76px !important;
  }
}
</style>
