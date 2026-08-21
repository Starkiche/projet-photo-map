<template>
  <div class="py-5">
    <v-row class="justify-center">
      <v-col cols="12">
        <div class="d-flex flex-column bg-primary pa-2 text-center py-5">
          <BaseTypography
            v-if="title"
            :text="title"
            :variant="ITypographyVariant.h5"
            text-color="white"
            class="font-weight-bold"
          />
          <div class="menu-cards-wrapper mt-4">
            <v-card
              v-for="item in menuCards"
              :key="item.title"
              class="pa-4 text-center d-flex flex-column align-center ga-2 menu-card"
              elevation="2"
              :style="{ cursor: disableLinks ? 'default' : 'pointer' }"
              @click="goToCard(item.route)"
            >
              <Vue3Lottie :animation-data="item.animation" :height="mobile ? 60 : 120" :width="mobile ? 60 : 120" />
              <BaseTypography
                :text="item.title"
                :variant="mobile ? ITypographyVariant.body2 : ITypographyVariant.body1"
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
import PhotographyAnimation from '@/assets/lottie/Photography.json'
import StoreAnimation from '@/assets/lottie/Store.json'
import TravelAnimation from '@/assets/lottie/Travel.json'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import router from '@/router'
import RouteName from '@/router/RouteName'
import { Vue3Lottie } from 'vue3-lottie'
import { useDisplay } from 'vuetify'

const { username, disableLinks, title } = defineProps<{ username?: string; disableLinks?: boolean; title?: string }>()

const { mobile } = useDisplay()

const menuCards = [
  { title: 'Photos à la une', route: RouteName.MAIN_PICTURES, animation: PhotographyAnimation },
  { title: 'Albums', route: RouteName.VOYAGES, animation: TravelAnimation },
  { title: 'Globe interactif', route: RouteName.ALL_PICTURES, animation: GlobeAnimation },
  { title: 'Bonnes adresses', route: RouteName.ADRESSES, animation: StoreAnimation }
]

// Pas de lien tant que la destination n'a pas de sens sans utilisateur (page d'accueil publique) —
// on retravaillera ces liens plus tard.
const goToCard = (route: string) => {
  if (disableLinks || !username) return
  router.push({ name: route, params: { username } })
}
</script>

<style>
.menu-cards-wrapper {
  display: flex;
  justify-content: center;
  flex-wrap: wrap;
  gap: 12px;
  padding: 0 12px;
}

.menu-card {
  width: 200px;
  transition:
    transform 0.2s ease,
    box-shadow 0.2s ease;
}

.menu-card:hover {
  transform: scale(1.05);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.15) !important;
}

@media (max-width: 600px) {
  .menu-cards-wrapper {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 10px;
    padding: 0 16px;
  }

  .menu-card {
    width: 100% !important;
    padding: 8px !important;
    height: 130px !important;
    overflow: hidden !important;
  }

  .menu-card .lottie-animation-container {
    flex-shrink: 0;
    overflow: hidden;
  }

  .menu-card:last-child {
    grid-column: 1 / -1;
    width: 50% !important;
    justify-self: center;
  }
}
</style>
