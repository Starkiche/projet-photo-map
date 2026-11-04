<template>
  <!-- Animation d'une fonctionnalité (bloc de /bienvenue, haut de sa page « En savoir plus »). -->
  <component :is="components[animation]" />
</template>

<script setup lang="ts">
import type { Component } from 'vue'
import type { ILandingAnimation } from '../landingFeatures'
import LandingAdressesAnim from './LandingAdressesAnim.vue'
import LandingAlbumsAnim from './LandingAlbumsAnim.vue'
import LandingGlobeMiniAnim from './LandingGlobeMiniAnim.vue'
import LandingPhotosAnim from './LandingPhotosAnim.vue'
import LandingPlannerAnim from './LandingPlannerAnim.vue'
import LandingProfileAnim from './LandingProfileAnim.vue'
import LandingRetoucheAnim from './LandingRetoucheAnim.vue'
import LandingSharedAnim from './LandingSharedAnim.vue'
import LandingVisibilityAnim from './LandingVisibilityAnim.vue'

defineProps<{ animation: ILandingAnimation }>()

const components: Record<ILandingAnimation, Component> = {
  albums: LandingAlbumsAnim,
  photos: LandingPhotosAnim,
  retouche: LandingRetoucheAnim,
  shared: LandingSharedAnim,
  profile: LandingProfileAnim,
  adresses: LandingAdressesAnim,
  globe: LandingGlobeMiniAnim,
  planner: LandingPlannerAnim,
  visibility: LandingVisibilityAnim
}
</script>
