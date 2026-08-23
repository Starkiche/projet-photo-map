<template>
  <div class="legal-page">
    <div class="legal-hero pa-6 pa-md-10 text-center">
      <v-icon :icon="mdiScaleBalance" size="40" color="primary" class="mb-3" />
      <BaseTypography :variant="ITypographyVariant.h1" text="Mentions légales" class="font-weight-bold d-block" />
    </div>

    <v-row class="pa-6 pa-md-10 pt-0" justify="center">
      <v-col cols="12" md="9" lg="8">
        <v-card
          v-for="section in sections"
          :key="section.title"
          rounded="lg"
          flat
          border
          class="pa-6 pa-md-8 mb-5"
        >
          <div class="d-flex align-center ga-3 mb-3">
            <v-icon :icon="section.icon" size="24" color="primary" />
            <BaseTypography :variant="ITypographyVariant.h3" :text="section.title" class="font-weight-bold" />
          </div>
          <BaseTypography
            v-for="(paragraph, i) in section.paragraphs"
            :key="i"
            :variant="ITypographyVariant.body2"
            :text="paragraph"
            class="text-medium-emphasis mb-2 legal-paragraph"
          />
        </v-card>

        <div class="text-center mt-6">
          <BaseTypography
            :variant="ITypographyVariant.caption"
            text="Une question sur ces mentions ?"
            class="text-medium-emphasis d-block mb-2"
          />
          <BaseBtnPrimary text="Nous contacter" :prepend-icon="mdiEmail" :to="{ name: RouteName.CONTACT }" size="small" />
        </div>
      </v-col>
    </v-row>
  </div>
</template>

<script setup lang="ts">
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import RouteName from '@/router/RouteName'
import { useLoaderStore } from '@/stores/loaderStore'
import {
  mdiAccountVoice,
  mdiCookieOutline,
  mdiDatabaseOutline,
  mdiEmail,
  mdiScaleBalance,
  mdiServerNetwork,
  mdiShieldLockOutline
} from '@mdi/js'
import { onMounted } from 'vue'

onMounted(() => {
  useLoaderStore().hide()
})

const sections = [
  {
    title: 'Éditeur du site',
    icon: mdiAccountVoice,
    paragraphs: [
      'Photo Map est un projet personnel, non commercial, édité par Martin Couderc.',
      'Contact : photoMap@gmail.com.'
    ]
  },
  {
    title: 'Hébergement',
    icon: mdiServerNetwork,
    paragraphs: [
      'Les photos et fichiers déposés sur le site sont stockés via Cloudflare R2 (Cloudflare, Inc.).',
      'La base de données est hébergée par Neon (Neon, Inc.).'
    ]
  },
  {
    title: 'Propriété intellectuelle',
    icon: mdiShieldLockOutline,
    paragraphs: [
      'Le code et le contenu propres au site sont la propriété de son éditeur, sauf mention contraire.',
      'Les photos, textes et contenus publiés par les utilisateurs restent leur propriété : en les publiant sur Photo Map, ils autorisent leur affichage sur le site dans le cadre normal de son fonctionnement (partage avec les autres utilisateurs selon les réglages de confidentialité choisis).'
    ]
  },
  {
    title: 'Données personnelles',
    icon: mdiDatabaseOutline,
    paragraphs: [
      'Ce site collecte les informations nécessaires à son fonctionnement : informations de compte (pseudo, e-mail), contenu publié (photos, albums, commentaires) et des statistiques de navigation anonymisées (pages consultées) à des fins d\'amélioration du service.',
      'Aucune donnée n\'est vendue ni partagée avec des tiers à des fins commerciales ou publicitaires.',
      'Vous pouvez demander la modification ou la suppression de vos données en nous contactant.'
    ]
  },
  {
    title: 'Cookies et traceurs',
    icon: mdiCookieOutline,
    paragraphs: [
      'Ce site utilise le stockage local de votre navigateur (localStorage) afin de vous garder connecté et de mémoriser certaines préférences d\'affichage.',
      'Aucun cookie publicitaire ni traceur tiers n\'est utilisé.'
    ]
  }
]
</script>

<style scoped>
.legal-page {
  max-width: 1100px;
  margin: 0 auto;
}

.legal-hero {
  padding-top: 4rem;
}

.legal-paragraph:last-child {
  margin-bottom: 0 !important;
}
</style>
