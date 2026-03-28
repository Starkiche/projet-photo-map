<template>
  <BaseTypography
    class="d-flex justify-center mt-8 mb-2 text-black300 font-weight-bold"
    text="Quelques photos à la une"
    :variant="ITypographyVariant.h3"
  />
  <div class="d-flex align-center justify-center ga-2">
    <v-btn :icon="mdiChevronLeft" variant="text" color="primary" @click="carouselPrev" />
    <div class="carousel-overflow" :style="mobile ? { width: '100%' } : {}">
      <Transition :name="carouselDirection === 'next' ? 'slide-left' : 'slide-right'">
        <div
          :key="carouselStart"
          class="carousel-track"
          :style="mobile ? { gridTemplateColumns: '1fr' } : {}"
        >
          <v-img
            v-for="photo in visibleCarouselPhotos"
            :key="photo.id"
            :src="photo.full"
            :height="mobile ? undefined : 500"
            :aspect-ratio="mobile ? 2 / 3 : undefined"
            cover
            class="cursor-pointer rounded"
            @click="openCarouselPhoto(photo)"
          />
        </div>
      </Transition>
    </div>
    <v-btn :icon="mdiChevronRight" variant="text" color="primary" @click="carouselNext" />
  </div>

  <div class="d-flex justify-center ga-2 my-4">
    <span
      v-for="i in 4"
      :key="i"
      class="carousel-dot"
      :class="{ 'carousel-dot--active': currentPage === i - 1 }"
    />
  </div>

  <div class="d-flex justify-center mb-4">
    <BaseBtnPrimary text="Voir toutes les photos à la une" :append-icon="mdiPlus" @click="goToMainPics()" />
  </div>
</template>

<script setup lang="ts">
import type { IPhoto } from '@/interfaces/IPhoto'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import router from '@/router'
import RouteName from '@/router/RouteName'
import { useGetHomePagePhotos } from '@/composables/photos/useGetHomePagePhotos'
import useModalStore from '@/stores/modalStore'
import { mdiChevronLeft, mdiChevronRight, mdiPlus } from '@mdi/js'
import { computed, onMounted, ref } from 'vue'
import { useDisplay } from 'vuetify'
import ModalOpenPhoto from '../../mainPicturesPage/components/ModalOpenPhoto.vue'

const { mobile } = useDisplay()
const modalStore = useModalStore()
const { getHomePagePhotos } = useGetHomePagePhotos()

const CAROUSEL_COUNT = 20
const PAGE_SIZE = 5

const carouselPhotos = ref<IPhoto[]>([])
const carouselStart = ref(0)
const carouselDirection = ref<'next' | 'prev'>('next')

const currentPage = computed(() => Math.round(carouselStart.value / PAGE_SIZE) % 4)

const visibleCarouselPhotos = computed(() => {
  const count = mobile.value ? 1 : PAGE_SIZE
  return Array.from(
    { length: count },
    (_, i) => carouselPhotos.value[(carouselStart.value + i) % carouselPhotos.value.length]
  ).filter((p): p is IPhoto => p !== undefined)
})

const carouselPrev = () => {
  const count = mobile.value ? 1 : PAGE_SIZE
  carouselDirection.value = 'prev'
  carouselStart.value = (carouselStart.value - count + carouselPhotos.value.length) % carouselPhotos.value.length
}

const carouselNext = () => {
  const count = mobile.value ? 1 : PAGE_SIZE
  carouselDirection.value = 'next'
  carouselStart.value = (carouselStart.value + count) % carouselPhotos.value.length
}

const openCarouselPhoto = (photo: IPhoto) => {
  modalStore.open({
    component: ModalOpenPhoto,
    componentProps: {
      photos: [photo],
      title: photo.title,
      singlePicture: true
    }
  })
}

const goToMainPics = () => {
  router.push({ name: RouteName.MAIN_PICTURES })
}

onMounted(async () => {
  const all = await getHomePagePhotos()
  const verticals = all.filter((p) => p.longueurPX > p.largeurPX)
  const shuffled = verticals.sort(() => Math.random() - 0.5)
  carouselPhotos.value = shuffled.slice(0, CAROUSEL_COUNT)
})
</script>

<style>
.carousel-overflow {
  width: min(1100px, 90vw);
  height: 500px;
  overflow: hidden;
  position: relative;
}

.carousel-track {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 12px;
  top: 0;
  left: 0;
}

.carousel-dot {
  display: inline-block;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background-color: rgba(0, 0, 0, 0.2);
  transition: background-color 0.3s ease;
}

.v-theme--darkTheme .carousel-dot {
  background-color: rgba(255, 255, 255, 0.25);
}

.carousel-dot--active {
  background-color: rgba(0, 0, 0, 0.7);
}

.v-theme--darkTheme .carousel-dot--active {
  background-color: rgba(255, 255, 255, 0.85);
}


.slide-left-enter-active,
.slide-left-leave-active,
.slide-right-enter-active,
.slide-right-leave-active {
  transition: transform 0.35s ease, opacity 0.35s ease;
  position: absolute;
  width: 100%;
}

.slide-left-enter-from {
  transform: translateX(100%);
  opacity: 0;
}
.slide-left-leave-to {
  transform: translateX(-100%);
  opacity: 0;
}

.slide-right-enter-from {
  transform: translateX(-100%);
  opacity: 0;
}
.slide-right-leave-to {
  transform: translateX(100%);
  opacity: 0;
}
</style>
