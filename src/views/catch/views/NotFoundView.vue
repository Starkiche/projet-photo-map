<template>
  <v-container class="h-screen w-100 pa-0 ma-0">
    <v-row class="my-5 justify-center">
      <BaseTypography class="text-red500" :variant="ITypographyVariant.h1" text="Cette page s'est envolée…" />
    </v-row>

    <v-row class="my-5 justify-center">
      <BaseTypography
        class="text-red500"
        :variant="ITypographyVariant.body1"
        text="Elle est inaccessible et n'existe plus… Retournez à la page d'accueil ou effectuez une recherche pour continuer votre navigation."
      />
    </v-row>

    <v-row class="justify-center my-5">
      <BaseBtnSecondary text="Retourner à la page d'accueil" @click="goHome" />
    </v-row>

    <v-row class="justify-center my-5">
      <div ref="applottie"></div>
    </v-row>
  </v-container>
</template>

<script lang="ts" setup>
import * as NotFoundViewAnimationData from '@/assets/lottie/Travel.json'
import { useHomeRoute } from '@/composables/utils/useHomeRoute'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import lottie from 'lottie-web'
import { useLoaderStore } from '@/stores/loaderStore'
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'

const router = useRouter()
const { homeRoute } = useHomeRoute()

const applottie = ref()

const goHome = () => {
  router.push(homeRoute())
}

onMounted(() => {
  useLoaderStore().hide()
  lottie.loadAnimation({
    container: applottie.value,
    renderer: 'svg',
    loop: true,
    autoplay: true,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    animationData: (NotFoundViewAnimationData as any).default
  })
})
</script>
