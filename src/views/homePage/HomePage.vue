<template>
  <div class="mb-5">
    <!-- Hero parallax -->
    <div class="hero-parallax">
      <div class="hero-overlay">
        <div class="hero-frame">
          <BaseTypography text="Martin Couderc" :variant="ITypographyVariant.h1" class="hero-title" />
          <BaseTypography text="Photographe en voyage" :variant="ITypographyVariant.body1" class="hero-subtitle" />
        </div>
      </div>
    </div>

    <div class="px-5">
      <div class="py-5">
        <v-row class="justify-center">
          <v-col cols="12">
            <div class="d-flex flex-column bg-primary pa-2 text-center py-5">
              <BaseTypography text="Sur ce site" text-color="wihte" :variant="ITypographyVariant.h3" />
              <div class="d-flex justify-center flex-wrap ga-3 mt-4">
                <v-card
                  v-for="item in menuCards"
                  :key="item.title"
                  class="pa-4 mx-3 mb-8 text-center d-flex flex-column align-center ga-2 menu-card"
                  elevation="2"
                  width="200"
                  style="cursor: pointer"
                  @click="router.push({ name: item.route })"
                >
                  <Vue3Lottie :animation-data="item.animation" :height="120" :width="120" />
                  <BaseTypography
                    :text="item.title"
                    :variant="ITypographyVariant.body1"
                    class="text-primary font-weight-bold"
                  />
                </v-card>
              </div>
            </div>
          </v-col>
        </v-row>
      </div>

      <!-- Carousel photos -->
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

      <div style="position: relative; z-index: 1">
        <v-row class="justify-center">
          <v-col cols="12" md="8">
            <div class="d-flex flex-column bg-primary pa-8 text-center">
              <BaseTypography text="Salut" text-color="wihte" :variant="ITypographyVariant.h1" />
              <BaseTypography
                text-color="wihte"
                text="J'aime prendre des photos en voyage, de bâtiments, de paysages. Mon kiff c'est jouer sur la profondeur de champ, avoir un zoom sympa pour créer de belles photos. Je ne suis certainement pas un vrai photographe, mais en vacances dans de beaux endroits c'est un paisir"
                :variant="ITypographyVariant.body1"
              />
            </div>
          </v-col>
        </v-row>
      </div>
      <img
        src="https://res.cloudinary.com/dpikr7x83/image/upload/q_auto,f_auto/v2/photos/background/mainPage"
        alt=""
        class="full-width-img"
      />

      <!-- Section derniers voyages : border collée aux cards, remonte dans l'image -->
      <div
        style="
          border-left: 8px solid rgb(var(--v-theme-primary));
          border-right: 8px solid rgb(var(--v-theme-primary));
          width: fit-content;
          margin-left: auto;
          margin-right: auto;
          margin-top: -4px;
          padding-top: 4px;
          padding-left: 64px;
          padding-right: 64px;
          position: relative;
          z-index: 1;
        "
      >
        <div style="margin-top: 24px">
          <BaseTypography
            class="text-black300 font-weight-bold text-center mb-4"
            text="Les derniers voyages"
            :variant="ITypographyVariant.h1"
          />
          <div style="position: relative">
            <!-- Cards principales -->
            <div class="d-flex flex-wrap justify-center" style="gap: 16px">
              <div v-for="voyage in lastVoyages" :key="voyage.id" style="width: 280px; max-width: 100%">
                <VoyageCard :card-infos="voyage" :image-height="130" :max-width="280" @image-settled="onImageSettled" />
              </div>
            </div>

            <!-- Cards preview (non-cliquables, opacité progressive) + bouton overlay -->
            <div v-if="previewVoyages.length" class="mt-4" style="position: relative">
              <div class="d-flex flex-wrap justify-center" style="gap: 16px; pointer-events: none">
                <div v-for="voyage in previewVoyages" :key="voyage.id" style="width: 280px; max-width: 100%">
                  <VoyageCard :card-infos="voyage" :image-height="130" :max-width="280" />
                </div>
              </div>

              <!-- Gradient overlay -->
              <div class="preview-gradient" />

              <!-- Bouton centré par-dessus le gradient -->
              <div
                style="
                  position: absolute;
                  top: 50%;
                  left: 0;
                  right: 0;
                  transform: translateY(-50%);
                  display: flex;
                  justify-content: center;
                  z-index: 1;
                "
              >
                <BaseBtnPrimary text="Voir tous les voyages" :append-icon="mdiPlus" @click="goToVoyages()" />
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Section bonnes adresses -->
      <v-divider color="primary" :content-offset="[12, 2.5]" opacity="1" thickness="2">
        <v-avatar class="border border-primary border-opacity-100" :icon="mdiSilverwareForkKnife" size="36" />
      </v-divider>
      <div class="text-center mb-6">
        <BaseTypography
          class="text-black300 font-weight-bold my-3"
          text="Tu cherches une bonne adresse pour visiter, bien manger, boire un coup dans un cadre sympa ou prendre un café ?"
          :variant="ITypographyVariant.h3"
        />
        <BaseTypography
          class="text-black500"
          text="Mes meilleures adresses sont ici :"
          :variant="ITypographyVariant.body1"
        />
      </div>
      <img
        src="@/assets/images/map-adresses-short.png"
        alt="Carte des adresses"
        class="map-adresses-img mt-4"
        @click="goToAdressesMap()"
      />
      <v-row class="mt-4" no-gutters>
        <v-col
          v-for="(src, i) in mainAdresseImgs"
          :key="i"
          cols="12"
          md="6"
          :class="i % 2 === 0 ? 'pr-md-2' : 'pl-md-2'"
        >
          <img
            :src="src"
            :alt="`Exemple adresse ${i + 1}`"
            class="adresse-example-img my-2"
            :class="i % 2 === 0 ? 'img-align-end' : 'img-align-start'"
          />
        </v-col>
      </v-row>
      <div style="position: relative">
        <v-row no-gutters>
          <v-col
            v-for="(src, i) in previewAdresseImgs"
            :key="i"
            cols="12"
            md="6"
            :class="i % 2 === 0 ? 'pr-md-2' : 'pl-md-2'"
          >
            <img
              :src="src"
              :alt="`Exemple adresse ${i + (sm ? 2 : 3)}`"
              class="adresse-example-img my-2"
              :class="i % 2 === 0 ? 'img-align-end' : 'img-align-start'"
            />
          </v-col>
        </v-row>
        <div class="preview-gradient" />
        <div
          style="
            position: absolute;
            top: 50%;
            left: 0;
            right: 0;
            transform: translateY(-50%);
            display: flex;
            justify-content: center;
            z-index: 1;
          "
        >
          <BaseBtnPrimary text="Voir toutes les bonnes adresses" :append-icon="mdiPlus" @click="goToAdresses()" />
        </div>
      </div>

      <!-- Section destinations -->
      <div class="mt-8">
        <v-divider color="primary" :content-offset="[12, 2.5]" opacity="1" thickness="2">
          <v-avatar class="border border-primary border-opacity-100" :icon="mdiMapSearch" size="36" />
        </v-divider>
      </div>
      <div class="text-center mb-6">
        <BaseTypography
          class="text-black300 font-weight-bold my-3"
          text="Envie de partir en voyage ?"
          :variant="ITypographyVariant.h3"
        />
        <BaseTypography
          class="text-black500"
          text="Retrouve toutes les destinations que j'ai visitées :"
          :variant="ITypographyVariant.body1"
        />
      </div>
      <div class="destinations-wrapper">
      <div class="destinations-grid">
        <div
          v-for="lieu in mainLieux"
          :key="lieu.id"
          class="destination-card cursor-pointer"
          @click="goToDestinations()"
        >
          <img :src="lieu.photo" :alt="lieu.nom" class="destination-img" />
          <div class="destination-overlay">
            <BaseTypography
              :text="lieu.titreAffiche || lieu.nom"
              :variant="ITypographyVariant.h3"
              class="destination-name"
            />
            <BaseTypography
              v-if="lieu.pays"
              :text="lieu.pays"
              :variant="ITypographyVariant.body2"
              class="destination-pays"
            />
          </div>
        </div>
      </div>
      <div v-if="previewLieux.length" style="position: relative; margin-top: 12px">
        <div class="destinations-grid" style="pointer-events: none">
          <div v-for="lieu in previewLieux" :key="lieu.id" class="destination-card">
            <img :src="lieu.photo" :alt="lieu.nom" class="destination-img" />
            <div class="destination-overlay">
              <BaseTypography
                :text="lieu.titreAffiche || lieu.nom"
                :variant="ITypographyVariant.h3"
                class="destination-name"
              />
              <BaseTypography
                v-if="lieu.pays"
                :text="lieu.pays"
                :variant="ITypographyVariant.body2"
                class="destination-pays"
              />
            </div>
          </div>
        </div>
        <div class="preview-gradient" />
        <div
          style="
            position: absolute;
            top: 50%;
            left: 0;
            right: 0;
            transform: translateY(-50%);
            display: flex;
            justify-content: center;
            z-index: 1;
          "
        >
          <BaseBtnPrimary text="Voir toutes les destinations" :append-icon="mdiPlus" @click="goToDestinations()" />
        </div>
      </div>
      </div>
    </div>
  </div>
  <v-btn :icon="mdiChevronUp" class="scroll-to-top" color="primary" variant="elevated" @click="scrollToTop()" />
</template>

<script setup lang="ts">
import adresseExample1 from '@/assets/images/adresse-example-1.png'
import adresseExample2 from '@/assets/images/adresse-example-2.png'
import adresseExample3 from '@/assets/images/adresse-example-3.png'
import adresseExample4 from '@/assets/images/adresse-example-4.png'
import GlobeAnimation from '@/assets/lottie/Globe.json'
import PhotographyAnimation from '@/assets/lottie/Photography.json'
import StoreAnimation from '@/assets/lottie/Store.json'
import LuggageAnimation from '@/assets/lottie/Luggage.json'
import TravelAnimation from '@/assets/lottie/Travel.json'
import { useGetVoyagesList } from '@/composables/voyages/useGetVoyagesList'
import type { ILieu } from '@/interfaces/ILieu'
import type { IPhoto } from '@/interfaces/IPhoto'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import router from '@/router'
import RouteName from '@/router/RouteName'
import { getAllLieux } from '@/services/lieuxService'
import { useLoaderStore } from '@/stores/loaderStore'
import useModalStore from '@/stores/modalStore'
import { mdiChevronLeft, mdiChevronRight, mdiChevronUp, mdiMapSearch, mdiPlus, mdiSilverwareForkKnife } from '@mdi/js'
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useDisplay } from 'vuetify'
import { Vue3Lottie } from 'vue3-lottie'
import ModalOpenPhoto from '../mainPicturesPage/components/ModalOpenPhoto.vue'
import VoyageCard from '../voyagesPage/components/VoyageCard.vue'
import type { IVoyage } from '../voyagesPage/interfaces/IVoyage'

const { sm, mobile } = useDisplay()

const adresseExampleImgs = [adresseExample1, adresseExample2, adresseExample3, adresseExample4]
const menuCards = [
  { title: 'Mes photos préférées', route: RouteName.MAIN_PICTURES, animation: PhotographyAnimation },
  { title: 'Mes Voyages', route: RouteName.VOYAGES, animation: TravelAnimation },
  { title: 'Mes photos sur un globe interactif', route: RouteName.ALL_PICTURES, animation: GlobeAnimation },
  { title: 'Toutes mes bonnes adresses', route: RouteName.ADRESSES, animation: StoreAnimation },
  { title: 'Mes destinations de voyage', route: RouteName.DESTINATIONS, animation: LuggageAnimation }
]

const modalStore = useModalStore()
const loaderStore = useLoaderStore()
const { getVoyagesList } = useGetVoyagesList()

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
const allVoyages = ref<IVoyage[]>([])

const sortedVoyages = computed(() => {
  return [...allVoyages.value].sort((a, b) => {
    const parseDate = (d: string) => {
      const [day, month, year] = d.split('-').map(Number)
      return new Date(year || 0, (month || 1) - 1, day || 1).getTime()
    }
    return parseDate(b.startDate) - parseDate(a.startDate)
  })
})

const lastVoyages = computed(() => sortedVoyages.value.slice(0, mobile.value ? 1 : sm.value ? 2 : 3))
const previewVoyages = computed(() => {
  if (mobile.value) {
    return sortedVoyages.value.slice(1, 2)
  }
  return sortedVoyages.value.slice(sm.value ? 2 : 3, sm.value ? 4 : 6)
})

const mainAdresseImgs = computed(() => adresseExampleImgs.slice(0, mobile.value ? 1 : sm.value ? 1 : 2))
const previewAdresseImgs = computed(() =>
  adresseExampleImgs.slice(mobile.value ? 1 : sm.value ? 1 : 2, mobile.value ? 2 : sm.value ? 2 : 4)
)

const settledCount = ref(0)
let loaderTimeout: ReturnType<typeof setTimeout> | null = null

const onImageSettled = () => {
  settledCount.value++
  if (settledCount.value >= lastVoyages.value.length) {
    if (loaderTimeout) clearTimeout(loaderTimeout)
    loaderStore.hide()
  }
}

const scrollToTop = () => {
  const main = document.getElementById('main')
  if (main) {
    main.scrollTo({ top: 0, behavior: 'smooth' })
  }
}

const goToVoyages = () => {
  router.push({ name: RouteName.VOYAGES })
}

const goToAdresses = () => {
  router.push({ name: RouteName.ADRESSES })
}

const goToAdressesMap = () => {
  sessionStorage.setItem('adresses-view', 'carte')
  router.push({ name: RouteName.ADRESSES })
}

const goToDestinations = () => {
  router.push({ name: RouteName.DESTINATIONS })
}

const allLieux = ref<ILieu[]>([])

const uniqueCountryLieux = computed(() => {
  const seen = new Set<string>()
  return allLieux.value
    .filter((l) => l.photo)
    .filter((l) => {
      const key = l.pays || l.nom
      if (seen.has(key)) {
        return false
      }
      seen.add(key)
      return true
    })
    .slice(0, 6)
})

const mainLieux = computed(() =>
  uniqueCountryLieux.value.slice(0, mobile.value ? 1 : sm.value ? 2 : 3)
)
const previewLieux = computed(() =>
  uniqueCountryLieux.value.slice(mobile.value ? 1 : sm.value ? 2 : 3)
)

const goToMainPics = () => {
  router.push({ name: RouteName.MAIN_PICTURES })
}

onMounted(async () => {
  loaderStore.show()
  allVoyages.value = await getVoyagesList()
  allLieux.value = await getAllLieux()
  if (!lastVoyages.value.length) {
    loaderStore.hide()
    return
  }
  loaderTimeout = setTimeout(() => loaderStore.hide(), 10_000)
  scrollToTop()
})

onUnmounted(() => {
  if (loaderTimeout) {
    clearTimeout(loaderTimeout)
  }
})
</script>

<style>
.hero-parallax {
  width: 100%;
  height: 70vh;
  background-image: url('@/assets/images/BG_HomePage.jpg');
  background-attachment: fixed;
  background-size: cover;
  background-position: center;
  position: relative;
}

.hero-overlay {
  position: absolute;
  inset: 0;
  background: rgba(0, 0, 0, 0.35);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
}

.hero-frame {
  border: 6px solid white;
  padding: 64px 88px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  width: fit-content;
}

.hero-title {
  color: #fff !important;
  font-weight: 700;
  text-shadow: 0 2px 8px rgba(0, 0, 0, 0.5);
}

.hero-subtitle {
  color: rgba(255, 255, 255, 0.85) !important;
  text-shadow: 0 1px 4px rgba(0, 0, 0, 0.4);
  font-style: italic;
}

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

.preview-gradient {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: linear-gradient(to bottom, rgba(255, 255, 255, 0.05) 0%, rgba(255, 255, 255, 0.7) 10%, white 80%);
  pointer-events: none;
}

.v-theme--darkTheme .preview-gradient {
  background: linear-gradient(to bottom, rgba(13, 13, 13, 0.05) 0%, rgba(13, 13, 13, 0.7) 10%, #0d0d0d 80%);
}

.scroll-to-top {
  position: fixed !important;
  bottom: 30px !important;
  right: 30px !important;
  z-index: 1000 !important;
}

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

/* Photos qui se déplacent (FLIP) */
.slide-left-move,
.slide-right-move {
  transition: transform 0.35s ease;
}

/* Entrée / sortie */
.slide-left-enter-active,
.slide-right-enter-active {
  transition: transform 0.35s ease;
}

.slide-left-leave-active,
.slide-right-leave-active {
  transition: transform 0.35s ease;
  position: absolute;
}

/* Next : entre par la droite, sort par la gauche */
.slide-left-enter-from {
  transform: translateX(100%);
}
.slide-left-leave-to {
  transform: translateX(-100%);
}

/* Prev : entre par la gauche, sort par la droite */
.slide-right-enter-from {
  transform: translateX(-100%);
}
.slide-right-leave-to {
  transform: translateX(100%);
}

.menu-card {
  transition:
    transform 0.2s ease,
    box-shadow 0.2s ease;
}

.menu-card:hover {
  transform: scale(1.05);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.15) !important;
}

.map-adresses-img {
  display: block;
  width: 100%;
  max-width: 600px;
  border-radius: 8px;
  cursor: pointer;
  transition: opacity 0.2s ease;
  margin: 0 auto;
}

.map-adresses-img:hover {
  opacity: 0.85;
}

.adresse-example-img {
  display: block;
  width: 100%;
  max-width: 600px;
  border-radius: 8px;
  transition: opacity 0.2s ease;
}

.img-align-end {
  margin-left: auto;
  margin-right: 0;
}

.img-align-start {
  margin-left: 0;
  margin-right: auto;
}

@media (max-width: 959px) {
  .img-align-end,
  .img-align-start {
    margin-left: auto;
    margin-right: auto;
  }
}

.adresse-example-img:hover {
  opacity: 0.85;
}

.destinations-wrapper {
  max-width: 900px;
  margin: 0 auto;
  width: 100%;
}

.destinations-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
}

@media (max-width: 959px) {
  .destinations-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (max-width: 599px) {
  .destinations-grid {
    grid-template-columns: 1fr;
  }
}

.destination-card {
  position: relative;
  border-radius: 8px;
  overflow: hidden;
  aspect-ratio: 4/3;
}

.destination-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.3s ease;
  display: block;
}

.destination-card:hover .destination-img {
  transform: scale(1.05);
}

.destination-overlay {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  background: linear-gradient(to top, rgba(0, 0, 0, 0.7) 0%, transparent 100%);
  padding: 16px 12px 12px;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.destination-name {
  color: white !important;
  font-weight: 700;
  text-shadow: 0 1px 4px rgba(0, 0, 0, 0.5);
}

.destination-pays {
  color: rgba(255, 255, 255, 0.85) !important;
  text-shadow: 0 1px 3px rgba(0, 0, 0, 0.4);
}

.full-width-img {
  display: block;
  width: calc(100% + 40px);
  margin-left: -20px; /* compense le px-5 du parent */
  height: 480px;
  object-fit: cover;
  margin-top: -80px; /* remonte l'image pour chevaucher le bas du bloc texte */
  position: relative;
  border: 8px solid rgb(var(--v-theme-primary));
  z-index: 0;
}
</style>
