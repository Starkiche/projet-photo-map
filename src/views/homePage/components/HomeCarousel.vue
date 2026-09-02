<template>
  <v-divider color="primary" :content-offset="[12, 2.5]" opacity="1" thickness="2" class="mx-5 mt-10">
    <v-avatar class="border border-primary border-opacity-100" :icon="mdiCamera" size="36" />
  </v-divider>

  <BaseTypography
    class="d-flex justify-center mt-3 mb-2 text-black300 font-weight-bold"
    text="Photos à la une :"
    :variant="ITypographyVariant.h3"
  />

  <EmptyState
    v-if="!isLoading && !carouselPhotos.length"
    :icon="mdiImageOffOutline"
    title="Aucune photo à la une pour l'instant"
    :cta-text="isOwnProfile ? 'Créer un album' : undefined"
    :cta-icon="mdiPlus"
    @cta-click="openAddVoyageModal"
  />

  <template v-else>
    <!-- Mobile : 4 photos random en grille statique -->
    <template v-if="mobile">
      <div class="mobile-photo-grid px-3">
        <v-img
          v-for="photo in mobilePhotos"
          :key="photo.id"
          :src="photo.url || photo.full"
          aspect-ratio="2/3"
          cover
          class="cursor-pointer rounded"
          @click="openCarouselPhoto(photo)"
        />
      </div>
    </template>

    <!-- Desktop : moins de 5 photos, pas de quoi faire défiler quoi que ce soit — juste les
         photos centrées, sans flèches ni pastilles. -->
    <template v-else-if="carouselPhotos.length < 5">
      <div class="d-flex justify-center flex-wrap ga-3">
        <v-img
          v-for="photo in carouselPhotos"
          :key="photo.id"
          :src="photo.url || photo.full"
          :height="400"
          width="266"
          cover
          class="cursor-pointer rounded flex-grow-0"
          @click="openCarouselPhoto(photo)"
        />
      </div>
    </template>

    <!-- Desktop : carrousel -->
    <template v-else>
      <div class="d-flex align-center justify-center ga-2">
        <v-btn :icon="mdiChevronLeft" variant="text" color="primary" @click="carouselPrev" />
        <div class="carousel-overflow">
          <Transition :name="carouselDirection === 'next' ? 'slide-left' : 'slide-right'">
            <div :key="carouselStart" class="carousel-track">
              <v-img
                v-for="photo in visibleCarouselPhotos"
                :key="photo.id"
                :src="photo.url || photo.full"
                :height="400"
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
        <span v-for="i in 4" :key="i" class="carousel-dot" :class="{ 'carousel-dot--active': currentPage === i - 1 }" />
      </div>
    </template>

    <div class="d-flex justify-center mb-8 mt-4">
      <BaseBtnPrimary text="Voir toutes les photos à la une" :append-icon="mdiPlus" @click="goToMainPics()" />
    </div>
  </template>
</template>

<script setup lang="ts">
import EmptyState from '@/components/app/EmptyState.vue'
import type { IPhoto } from '@/interfaces/IPhoto'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import router from '@/router'
import RouteName from '@/router/RouteName'
import { useGetHomePagePhotos } from '@/composables/photos/useGetHomePagePhotos'
import useModalStore from '@/stores/modalStore'
import { mdiCamera, mdiChevronLeft, mdiChevronRight, mdiImageOffOutline, mdiPlus } from '@mdi/js'
import { computed, onMounted, ref } from 'vue'
import { useDisplay } from 'vuetify'
import ModalOpenPhoto from '../../mainPicturesPage/components/ModalOpenPhoto.vue'

const { username, isOwnProfile } = defineProps<{ username: string; isOwnProfile: boolean }>()

const { mobile } = useDisplay()
const modalStore = useModalStore()
const { getHomePagePhotos } = useGetHomePagePhotos()
const isLoading = ref(true)

const CAROUSEL_COUNT = 20
const PAGE_SIZE = 4

const carouselPhotos = ref<IPhoto[]>([])
const carouselStart = ref(0)
const carouselDirection = ref<'next' | 'prev'>('next')

const currentPage = computed(() => Math.round(carouselStart.value / PAGE_SIZE) % 4)
const mobilePhotos = computed(() => carouselPhotos.value.slice(0, 4))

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
      singlePicture: true,
      isOwnContent: isOwnProfile
    }
  })
}

const goToMainPics = () => {
  router.push({ name: RouteName.MAIN_PICTURES, params: { username } })
}

const openAddVoyageModal = () => {
  if (!isOwnProfile) return
  router.push({ name: RouteName.ADD_ALBUM, params: { username } })
}

onMounted(async () => {
  try {
    const all = await getHomePagePhotos(username)
    const verticals = all.filter((p) => p.longueurPX > p.largeurPX)
    const shuffled = verticals.sort(() => Math.random() - 0.5)
    carouselPhotos.value = shuffled.slice(0, CAROUSEL_COUNT)
  } finally {
    isLoading.value = false
  }
})
</script>

<style>
.mobile-photo-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

.carousel-overflow {
  width: min(1100px, 90vw);
  height: 410px;
  overflow: hidden;
  position: relative;
}

.carousel-track {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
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
  transition:
    transform 0.35s ease,
    opacity 0.35s ease;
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
