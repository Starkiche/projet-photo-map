<template>
  <div class="legal-page">
    <PmIconBtn :icon="mdiArrowLeft" label="Retour" size="lg" variant="frost" class="legal-back" @click="goBack" />
    <div class="legal-hero pa-6 pa-md-10 text-center">
      <v-icon :icon="mdiCompassOutline" size="32" color="primaryText" class="mb-3" />
      <BaseTypography :variant="ITypographyVariant.h1" text="À propos" class="font-weight-bold d-block mb-3" />
      <BaseTypography
        :variant="ITypographyVariant.h2"
        text="Photo Map, c'est l'appli que j'aurais aimé avoir pour ranger mes voyages."
        class="d-block text-medium-emphasis legal-subtitle"
      />
    </div>

    <v-row class="pa-6 pa-md-10 pt-0" justify="center">
      <v-col cols="12" md="9" lg="8">
        <v-card rounded="lg" flat border class="pa-6 pa-md-8 mb-5">
          <div class="d-flex align-center ga-3 mb-3">
            <v-icon :icon="mdiLightbulbOutline" size="24" color="primaryText" />
            <BaseTypography :variant="ITypographyVariant.h3" text="Pourquoi cette appli" class="font-weight-bold" />
          </div>
          <BaseTypography
            :variant="ITypographyVariant.body2"
            text="Après chaque voyage, mes photos finissaient éparpillées entre mon téléphone, un disque dur et trois clouds différents — impossible de retrouver rapidement où avait été prise telle photo, ou de se souvenir de ce petit restaurant repéré sur la route."
            class="text-medium-emphasis mb-2 legal-paragraph"
          />
          <BaseTypography
            :variant="ITypographyVariant.body2"
            text="Photo Map est né de cette frustration : un seul endroit pour cartographier ses voyages, garder une trace de ses bonnes adresses, et les partager avec qui on veut."
            class="text-medium-emphasis mb-2 legal-paragraph"
          />
        </v-card>

        <v-card rounded="lg" flat border class="pa-6 pa-md-8 mb-5">
          <div class="d-flex align-center ga-3 mb-3">
            <v-icon :icon="mdiCodeTags" size="24" color="primaryText" />
            <BaseTypography :variant="ITypographyVariant.h3" text="Un projet personnel" class="font-weight-bold" />
          </div>
          <BaseTypography
            :variant="ITypographyVariant.body2"
            text="Photo Map est développé et maintenu par une seule personne, sur son temps libre — pas par une entreprise. Pas de publicité, pas de revente de données : juste une appli pensée pour ses propres voyages, ouverte à qui veut s'en servir."
            class="text-medium-emphasis mb-2 legal-paragraph"
          />
          <BaseTypography
            :variant="ITypographyVariant.body2"
            text="Elle évolue au fil des retours des utilisateurs et de mes propres voyages — une idée d'amélioration, un bug repéré ? Un message suffit."
            class="text-medium-emphasis mb-2 legal-paragraph"
          />
        </v-card>

        <v-card rounded="lg" flat border class="pa-6 pa-md-8 mb-5">
          <div class="d-flex align-center ga-3 mb-3">
            <v-icon :icon="mdiShieldCheckOutline" size="24" color="primaryText" />
            <BaseTypography :variant="ITypographyVariant.h3" text="Vos souvenirs, vos règles" class="font-weight-bold" />
          </div>
          <BaseTypography
            :variant="ITypographyVariant.body2"
            text="Chaque album a son propre réglage de confidentialité — public, réservé à vos abonnés, ou strictement privé. C'est toujours vous qui décidez qui voit quoi, album par album."
            class="text-medium-emphasis mb-2 legal-paragraph"
          />
        </v-card>

        <div class="text-center mt-6">
          <BaseTypography
            :variant="ITypographyVariant.caption"
            text="Une question, une idée à proposer ?"
            class="text-medium-emphasis d-block mb-2"
          />
          <PmBtn size="sm" text="Nous contacter" :icon="mdiEmail" :to="{ name: RouteName.CONTACT }" />
        </div>
      </v-col>
    </v-row>
  </div>
</template>

<script setup lang="ts">
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import RouteName from '@/router/RouteName'
import { useLoaderStore } from '@/stores/loaderStore'
import {
  mdiArrowLeft,
  mdiCodeTags,
  mdiCompassOutline,
  mdiEmail,
  mdiLightbulbOutline,
  mdiShieldCheckOutline
} from '@mdi/js'
import { onMounted } from 'vue'
import { goBackOrHome } from './legalBack'

const goBack = goBackOrHome

onMounted(() => {
  useLoaderStore().hide()
})
</script>

<style scoped>
.legal-page {
  position: relative;
  max-width: 1100px;
  margin: 0 auto;
}

.legal-back {
  position: absolute;
  top: 16px;
  left: 16px;
  z-index: 1;
}

.legal-hero {
  padding-top: 4rem;
}

.legal-subtitle {
  max-width: 560px;
  margin-left: auto;
  margin-right: auto;
}

.legal-paragraph:last-child {
  margin-bottom: 0 !important;
}
</style>
