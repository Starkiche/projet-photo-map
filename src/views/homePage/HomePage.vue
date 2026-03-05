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
        text="Photographe, mais seulement en voyage"
        :variant="ITypographyVariant.body2"
      />
      Notes: faire une section 'Notes de voyage' dans consult voyage; mettre un bouton 'voir les bonnes adresses à
      Madère'
    </div>

    <div class="py-5">
      <v-row class="justify-center">
        <v-col cols="12">
          <div class="d-flex flex-column bg-primary pa-2 text-center py-5">
            <BaseTypography text="Tu peux retrouver ici :" text-color="wihte" :variant="ITypographyVariant.h3" />
            <div class="d-flex justify-center flex-wrap ga-3 mt-4">
              <v-card
                v-for="item in menuCards"
                :key="item.title"
                class="pa-4 mx-3 text-center d-flex flex-column align-center ga-2"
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

    <!-- Section derniers voyages -->
    <BaseTypography
      class="text-black300 font-weight-bold text-center mb-6"
      text="Derniers voyages"
      :variant="ITypographyVariant.h1"
    />
    <div style="position: relative">
      <!-- Cards principales -->
      <div class="d-flex justify-center ga-4 flex-wrap">
        <div v-for="voyage in lastVoyages" :key="voyage.id" style="width: 280px">
          <VoyageCard :card-infos="voyage" :image-height="130" :max-width="280" @image-settled="onImageSettled" />
        </div>
      </div>

      <!-- Cards preview (non-cliquables, opacité progressive) + bouton overlay -->
      <div v-if="previewVoyages.length" class="mt-4" style="position: relative">
        <div class="d-flex justify-center ga-4 flex-wrap" style="pointer-events: none">
          <div v-for="voyage in previewVoyages" :key="voyage.id" style="width: 280px">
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
          <BaseBtnPrimary text="Voir tous les voyages +" @click="goToVoyages()" />
        </div>
      </div>
    </div>

    <div style="position: relative; z-index: 1">
      <v-row class="justify-center">
        <v-col cols="12" md="8">
          <div class="d-flex flex-column bg-primary pa-8 text-center">
            <BaseTypography text="Salut" text-color="wihte" :variant="ITypographyVariant.h1" />
            <BaseTypography
              text-color="wihte"
              text="J'aime prendre des photos en voyage, de bâtiments, de paysages. Mon kiff c'est jouer sur la profondeur de champ, avoir un zoom sympa pour créer de belles photos. Je ne suis certaainement pas un vrai photographe, mais en vacances dans de beaux endroits c'est un paisir"
              :variant="ITypographyVariant.body1"
            />
          </div>
        </v-col>
      </v-row>
    </div>
    <img
      src="https://res.cloudinary.com/dpikr7x83/image/upload/q_auto,f_auto/photos/background/mainPage"
      alt=""
      class="full-width-img"
    />
  </div>
  <v-btn :icon="mdiChevronUp" class="scroll-to-top" color="primary" variant="elevated" @click="scrollToTop()" />
</template>

<script setup lang="ts">
import { useGetVoyagesList } from '@/composables/voyages/useGetVoyagesList'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import router from '@/router'
import RouteName from '@/router/RouteName'
import { useLoaderStore } from '@/stores/loaderStore'
import { mdiChevronUp } from '@mdi/js'
import { computed, onMounted, onUnmounted, ref } from 'vue'
import VoyageCard from '../voyagesPage/components/VoyageCard.vue'
import type { IVoyage } from '../voyagesPage/interfaces/IVoyage'
import { Vue3Lottie } from 'vue3-lottie'
import PhotographyAnimation from '@/assets/lottie/Photography.json'
import TravelAnimation from '@/assets/lottie/Travel.json'
import GlobeAnimation from '@/assets/lottie/Globe.json'
import StoreAnimation from '@/assets/lottie/Store.json'

const menuCards = [
  { title: 'Mes photos préférées', route: RouteName.MAIN_PICTURES, animation: PhotographyAnimation },
  { title: 'Mes Voyages', route: RouteName.VOYAGES, animation: TravelAnimation },
  { title: 'Mes photos sur un globe interactif', route: RouteName.ALL_PICTURES, animation: GlobeAnimation },
  { title: 'Toutes mes bonnes adresses', route: RouteName.ADRESSES, animation: StoreAnimation }
]

const loaderStore = useLoaderStore()
const { getVoyagesList } = useGetVoyagesList()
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

const lastVoyages = computed(() => sortedVoyages.value.slice(0, 3))
const previewVoyages = computed(() => sortedVoyages.value.slice(3, 6))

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

onMounted(async () => {
  loaderStore.show()
  allVoyages.value = await getVoyagesList()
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

.scroll-to-top {
  position: fixed !important;
  bottom: 30px !important;
  right: 30px !important;
  z-index: 1000 !important;
}

.full-width-img {
  display: block;
  width: calc(100% + 40px);
  margin-left: -20px; /* compense le px-5 du parent */
  height: 480px;
  object-fit: cover;
  margin-top: -80px; /* remonte l'image pour chevaucher le bas du bloc texte */
  position: relative;
  z-index: 0;
}
</style>
