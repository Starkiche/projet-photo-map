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
        text="Photos de voyage"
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

  <!-- DEBUG PANEL — à supprimer après investigation -->
  <div class="debug-panel">
    <div class="debug-line">📸 photos.length = {{ photos.length }}</div>
    <div class="debug-line">✅ settled = {{ settledCount }} / {{ photos.length }}</div>
    <div v-for="(log, i) in debugLogs" :key="i" class="debug-line" :class="log.type">{{ log.msg }}</div>
  </div>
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
const debugLogs = ref<{ msg: string; type: 'info' | 'error' | 'warn' }[]>([])
const dlog = (msg: string, type: 'info' | 'error' | 'warn' = 'info') => {
  debugLogs.value.push({ msg: `[${new Date().toLocaleTimeString()}] ${msg}`, type })
}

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
  dlog('onMounted — début fetch')
  try {
    const homePagePhotos = await getHomePagePhotos()
    dlog(`fetch OK — ${homePagePhotos.length} photos isDisplayedOnHomePage`)
    if (homePagePhotos[0]) dlog(`ex: ${homePagePhotos[0].title} | url=${homePagePhotos[0].url?.slice(0, 40)}`)
    photos.value = shuffleArray(homePagePhotos)
  } catch (e) {
    dlog(`ERREUR fetch: ${e}`, 'error')
    loaderStore.hide()
    return
  }

  if (!photos.value.length) {
    dlog('⚠️ photos vides après filtre', 'warn')
    loaderStore.hide()
    return
  }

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

.debug-panel {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  z-index: 9998;
  background: rgba(0, 0, 0, 0.85);
  color: #0f0;
  font-size: 11px;
  font-family: monospace;
  max-height: 35vh;
  overflow-y: auto;
  padding: 6px 10px;
}
.debug-line { padding: 1px 0; }
.debug-line.error { color: #f66; }
.debug-line.warn { color: #fa0; }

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
