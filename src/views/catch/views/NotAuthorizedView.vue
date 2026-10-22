<template>
  <v-container class="h-screen w-100 pa-0 ma-0">
    <v-row class="my-5 justify-center">
      <BaseTypography
        class="text-red500"
        :variant="ITypographyVariant.h1"
        :text="$t('catch.pageNotAuthorized.title')"
      />
    </v-row>

    <v-row class="my-5 justify-center">
      <BaseTypography
        class="text-red500"
        :variant="ITypographyVariant.body2"
        :text="$t('catch.pageNotAuthorized.subTitle')"
        isHtml
      />
    </v-row>

    <v-row class="justify-center my-5">
      <BaseBtnSecondary :text="$t('catch.pageNotAuthorized.btnLabel')" @click="goHome" />
    </v-row>
  </v-container>
</template>

<script lang="ts" setup>
import { useHomeRoute } from '@/composables/utils/useHomeRoute'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { useLoaderStore } from '@/stores/loaderStore'
import { onMounted } from 'vue'
import { useRouter } from 'vue-router'

const router = useRouter()

// Page statique : rien à charger, l'écran de chargement du routeur est masqué tout de suite.
onMounted(() => useLoaderStore().hide())
const { homeRoute } = useHomeRoute()

const goHome = () => {
  router.push(homeRoute())
}
</script>
