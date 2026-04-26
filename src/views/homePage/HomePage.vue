<template>
  <div class="mb-5">
    <HomeHero />
    <div class="px-5">
      <HomeMenuCards />
      <HomeCarousel />
      <HomeBio />
      <HomeVoyages :voyages="allVoyages" @loaded="onVoyagesLoaded" />
      <HomeAdresses />
      <HomeDestinations :lieux="allLieux" />
    </div>
  </div>
  <v-btn :icon="mdiChevronUp" class="scroll-to-top" color="primary" variant="elevated" @click="scrollToTop()" />
  <v-snackbar v-model="showColdStartMessage" :timeout="-1" location="bottom" color="info">
    <v-progress-circular indeterminate size="16" class="mr-2" />
    Démarrage du serveur en cours...
  </v-snackbar>
</template>

<script setup lang="ts">
import type { ILieu } from '@/interfaces/ILieu'
import { useGetVoyagesList } from '@/composables/voyages/useGetVoyagesList'
import { getAllLieux } from '@/services/lieuxService'
import { useLoaderStore } from '@/stores/loaderStore'
import { mdiChevronUp } from '@mdi/js'
import { onMounted, onUnmounted, ref } from 'vue'
import type { IVoyage } from '../voyagesPage/interfaces/IVoyage'
import HomeHero from './components/HomeHero.vue'
import HomeMenuCards from './components/HomeMenuCards.vue'
import HomeCarousel from './components/HomeCarousel.vue'
import HomeBio from './components/HomeBio.vue'
import HomeVoyages from './components/HomeVoyages.vue'
import HomeAdresses from './components/HomeAdresses.vue'
import HomeDestinations from './components/HomeDestinations.vue'

const loaderStore = useLoaderStore()
const { getVoyagesList } = useGetVoyagesList()

const allVoyages = ref<IVoyage[]>([])
const allLieux = ref<ILieu[]>([])
const showColdStartMessage = ref(false)
let loaderTimeout: ReturnType<typeof setTimeout> | null = null
let coldStartTimer: ReturnType<typeof setTimeout> | null = null

const onVoyagesLoaded = () => {
  if (loaderTimeout) clearTimeout(loaderTimeout)
  loaderStore.hide()
}

const scrollToTop = () => {
  const main = document.getElementById('main')
  if (main) {
    main.scrollTo({ top: 0, behavior: 'smooth' })
  }
}

const fetchData = async (): Promise<boolean> => {
  try {
    ;[allVoyages.value, allLieux.value] = await Promise.all([getVoyagesList(), getAllLieux()])
    return true
  } catch {
    return false
  }
}

onMounted(async () => {
  loaderStore.show()

  // Show "cold start" message if backend takes more than 4s to respond
  coldStartTimer = setTimeout(() => {
    showColdStartMessage.value = true
  }, 4000)

  let success = await fetchData()

  // Retry up to 3 times with 8s delay between attempts (Render cold start ~30-50s)
  let attempts = 0
  while (!success && attempts < 3) {
    await new Promise((resolve) => setTimeout(resolve, 8000))
    success = await fetchData()
    attempts++
  }

  if (coldStartTimer) clearTimeout(coldStartTimer)
  showColdStartMessage.value = false

  if (!allVoyages.value.length) {
    loaderStore.hide()
    return
  }
  loaderTimeout = setTimeout(() => loaderStore.hide(), 10_000)
  scrollToTop()
})

onUnmounted(() => {
  if (loaderTimeout) clearTimeout(loaderTimeout)
  if (coldStartTimer) clearTimeout(coldStartTimer)
})
</script>

<style>
.preview-gradient {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: linear-gradient(to bottom, rgba(255, 255, 255, 0.05) 0%, rgba(255, 255, 255, 0.7) 10%, white 80%);
  pointer-events: none;
  z-index: 1;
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

@media (max-width: 600px) {
  .scroll-to-top {
    bottom: 86px !important;
  }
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
</style>
