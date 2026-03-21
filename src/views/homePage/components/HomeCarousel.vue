<template>
  <BaseTypography
    class="d-flex justify-center mt-8 mb-2 text-black300 font-weight-bold"
    text="Quelques photos à la une"
    :variant="ITypographyVariant.h3"
  />
  <div v-if="visibleCarouselPhotos.length" class="d-flex align-center justify-center ga-2">
    <v-btn :icon="mdiChevronLeft" variant="text" color="primary" @click="carouselPrev" />
    <div class="carousel-overflow" :style="mobile ? { width: '100%' } : {}">
      <TransitionGroup
        :name="carouselDirection === 'next' ? 'slide-left' : 'slide-right'"
        tag="div"
        class="carousel-track"
        :style="mobile ? { gridTemplateColumns: '1fr' } : {}"
      >
        <v-img
          v-for="photo in visibleCarouselPhotos"
          :key="photo.id"
          :src="photo.full"
          :height="mobile ? undefined : 300"
          :aspect-ratio="mobile ? 3 / 4 : undefined"
          cover
          class="cursor-pointer rounded"
          @click="openCarouselPhoto(photo)"
        />
      </TransitionGroup>
    </div>
    <v-btn :icon="mdiChevronRight" variant="text" color="primary" @click="carouselNext" />
  </div>
  <div class="d-flex justify-center my-4">
    <BaseBtnPrimary text="Voir toutes les photos à la une" :append-icon="mdiPlus" @click="goToMainPics()" />
  </div>
</template>

<script setup lang="ts">
import type { IPhoto } from '@/interfaces/IPhoto'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import router from '@/router'
import RouteName from '@/router/RouteName'
import useModalStore from '@/stores/modalStore'
import { mdiChevronLeft, mdiChevronRight, mdiPlus } from '@mdi/js'
import { computed, ref } from 'vue'
import { useDisplay } from 'vuetify'
import ModalOpenPhoto from '../../mainPicturesPage/components/ModalOpenPhoto.vue'

const { mobile } = useDisplay()
const modalStore = useModalStore()

const CLOUDINARY = 'https://res.cloudinary.com/dpikr7x83/image/upload/q_auto,f_auto/'
const makePhoto = (id: number, publicId: string): IPhoto => ({
  id,
  title: `carousel-${id}`,
  thumb: CLOUDINARY + publicId,
  full: CLOUDINARY + publicId,
  type: 'image',
  latitude: 0,
  longitude: 0,
  size: 0,
  date: '',
  isDisplayedOnHomePage: true,
  isMain: false,
  cameraModel: '',
  largeurPX: 1,
  longueurPX: 0,
  sizeLevel: 1
})

const carouselPhotos: IPhoto[] = [
  makePhoto(1, 'photos/voyages/2025-06-madere/me9ftxkz0rdgzvxxa3zn'),
  makePhoto(2, 'photos/voyages/2025-05-levant/lz8pqsniy5kgiyrxifen'),
  makePhoto(3, 'photos/voyages/2025-05-saint-malo/s0ekrslcutfgm6xkgcdq'),
  makePhoto(4, 'photos/voyages/2025-06-turballe/a2g4z3jg4yexlrtft0te'),
  makePhoto(5, 'photos/voyages/202512-lyon/pbwowdgmtqbcbfxbrjcn'),
  makePhoto(6, 'photos/voyages/2025-06-madere/cuotu6veyt56uhyy3du7'),
  makePhoto(7, 'photos/voyages/2025-06-madere/gmhrgb9bbf2fui3piezl'),
  makePhoto(8, 'photos/voyages/2025-10-venise/wganxjc1cj7hiqyglpsh'),
  makePhoto(9, 'photos/voyages/2025-10-venise/u6apbuoogffx5drvloji'),
  makePhoto(10, 'photos/voyages/2025-10-venise/iw9gklr0zmnxjtjrtawm'),
  makePhoto(11, 'photos/voyages/2024-12-marrakech/k13glcg7esbuxxkt1xrk'),
  makePhoto(12, 'photos/voyages/2025-05-chapois/nk3icgkow4moh5dezxnn')
]

const carouselStart = ref(0)
const carouselDirection = ref<'next' | 'prev'>('next')

const visibleCarouselPhotos = computed(() => {
  const count = mobile.value ? 1 : 5
  return Array.from(
    { length: count },
    (_, i) => carouselPhotos[(carouselStart.value + i) % carouselPhotos.length]
  ).filter((p): p is IPhoto => p !== undefined)
})

const carouselPrev = () => {
  carouselDirection.value = 'prev'
  carouselStart.value = (carouselStart.value - 1 + carouselPhotos.length) % carouselPhotos.length
}

const carouselNext = () => {
  carouselDirection.value = 'next'
  carouselStart.value = (carouselStart.value + 1) % carouselPhotos.length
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
</script>

<style>
.carousel-overflow {
  width: 750px;
  overflow: hidden;
}

.carousel-track {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 12px;
  position: relative;
}

.slide-left-move,
.slide-right-move {
  transition: transform 0.35s ease;
}

.slide-left-enter-active,
.slide-right-enter-active {
  transition: transform 0.35s ease;
}

.slide-left-leave-active,
.slide-right-leave-active {
  transition: transform 0.35s ease;
  position: absolute;
}

.slide-left-enter-from {
  transform: translateX(100%);
}
.slide-left-leave-to {
  transform: translateX(-100%);
}

.slide-right-enter-from {
  transform: translateX(-100%);
}
.slide-right-leave-to {
  transform: translateX(100%);
}
</style>
