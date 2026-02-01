<template>
  <v-container fluid class="bg-white position-fixed z-index-max" height="100%" width="100%">
    <v-row class="d-flex flex-column align-center justify-center ma-0 pa-0 h-100">
      <LottieLoader />
      <BaseTypography :variant="ITypographyVariant.h6" text="Chargement en cours..." class="text-grey800" />
    </v-row>
  </v-container>
</template>

<script lang="ts" setup>
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import LottieLoader from '../shared/lottie/LottieLoader.vue'
</script>
