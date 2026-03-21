<template>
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
</template>

<script setup lang="ts">
import GlobeAnimation from '@/assets/lottie/Globe.json'
import LuggageAnimation from '@/assets/lottie/Luggage.json'
import PhotographyAnimation from '@/assets/lottie/Photography.json'
import StoreAnimation from '@/assets/lottie/Store.json'
import TravelAnimation from '@/assets/lottie/Travel.json'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import router from '@/router'
import RouteName from '@/router/RouteName'
import { Vue3Lottie } from 'vue3-lottie'

const menuCards = [
  { title: 'Mes photos préférées', route: RouteName.MAIN_PICTURES, animation: PhotographyAnimation },
  { title: 'Mes Voyages', route: RouteName.VOYAGES, animation: TravelAnimation },
  { title: 'Mes photos sur un globe interactif', route: RouteName.ALL_PICTURES, animation: GlobeAnimation },
  { title: 'Toutes mes bonnes adresses', route: RouteName.ADRESSES, animation: StoreAnimation },
  { title: 'Mes destinations de voyage', route: RouteName.DESTINATIONS, animation: LuggageAnimation }
]
</script>

<style>
.menu-card {
  transition:
    transform 0.2s ease,
    box-shadow 0.2s ease;
}

.menu-card:hover {
  transform: scale(1.05);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.15) !important;
}
</style>
