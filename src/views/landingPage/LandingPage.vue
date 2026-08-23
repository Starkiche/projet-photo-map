<template>
  <div class="landing-page">
    <div class="landing-hero pa-6 pa-md-10 text-center">
      <BaseTypography
        :variant="ITypographyVariant.h1"
        text="Photo Map"
        class="font-weight-bold d-block mb-4"
      />
      <BaseTypography
        :variant="ITypographyVariant.h2"
        text="Cartographiez vos voyages, partagez vos photos et vos bonnes adresses."
        class="d-block mb-8 text-medium-emphasis landing-subtitle"
      />
      <div class="d-flex justify-center ga-4 flex-wrap">
        <BaseBtnPrimary text="Se connecter" size="large" @click="openAuthModal" />
        <BaseBtnPrimary text="S'inscrire" variant="outlined" size="large" @click="goToRegister" />
      </div>
    </div>

    <HomeMenuCards disable-links />

    <div class="landing-features pa-6 pa-md-10">
      <v-row>
        <v-col cols="12" sm="4">
          <v-card rounded="lg" flat border class="pa-6 text-center h-100">
            <v-icon :icon="mdiMapMarkerPath" size="32" color="primary" class="mb-3" />
            <BaseTypography :variant="ITypographyVariant.h3" text="Vos voyages sur une carte" class="font-weight-bold d-block mb-2" />
            <BaseTypography
              :variant="ITypographyVariant.body2"
              text="Chaque voyage devient une carte interactive : lieux visités, photos géolocalisées, notes de route."
              class="text-medium-emphasis"
            />
          </v-card>
        </v-col>
        <v-col cols="12" sm="4">
          <v-card rounded="lg" flat border class="pa-6 text-center h-100">
            <v-icon :icon="mdiAccountGroup" size="32" color="primary" class="mb-3" />
            <BaseTypography :variant="ITypographyVariant.h3" text="Un profil, votre communauté" class="font-weight-bold d-block mb-2" />
            <BaseTypography
              :variant="ITypographyVariant.body2"
              text="Suivez d'autres voyageurs, devenez amis, échangez sur vos aventures."
              class="text-medium-emphasis"
            />
          </v-card>
        </v-col>
        <v-col cols="12" sm="4">
          <v-card rounded="lg" flat border class="pa-6 text-center h-100">
            <v-icon :icon="mdiSilverwareForkKnife" size="32" color="primary" class="mb-3" />
            <BaseTypography :variant="ITypographyVariant.h3" text="Vos bonnes adresses" class="font-weight-bold d-block mb-2" />
            <BaseTypography
              :variant="ITypographyVariant.body2"
              text="Gardez une trace des restaurants, lieux et adresses qui valent le détour."
              class="text-medium-emphasis"
            />
          </v-card>
        </v-col>
      </v-row>
    </div>

    <div class="landing-cta pa-6 pa-md-10 text-center">
      <BaseTypography
        :variant="ITypographyVariant.body2"
        text="Prêt à partager vos voyages ?"
        class="text-medium-emphasis mb-4"
      />
      <BaseBtnPrimary text="Créer un compte" @click="goToRegister" />
    </div>
  </div>
</template>

<script setup lang="ts">
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import HomeMenuCards from '@/views/homePage/components/HomeMenuCards.vue'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import router from '@/router'
import RouteName from '@/router/RouteName'
import useModalStore from '@/stores/modalStore'
import { useLoaderStore } from '@/stores/loaderStore'
import { mdiAccountGroup, mdiMapMarkerPath, mdiSilverwareForkKnife } from '@mdi/js'
import { onMounted } from 'vue'

const modalStore = useModalStore()

onMounted(() => {
  useLoaderStore().hide()
})

const openAuthModal = async () => {
  const AuthModal = (await import('@/components/app/AuthModal.vue')).default
  modalStore.open({ component: AuthModal })
}

const goToRegister = () => {
  router.push({ name: RouteName.REGISTER })
}
</script>

<style scoped>
.landing-page {
  max-width: 1100px;
  margin: 0 auto;
}

.landing-hero {
  padding-top: 4rem;
}

.landing-subtitle {
  max-width: 640px;
  margin-left: auto;
  margin-right: auto;
}
</style>
