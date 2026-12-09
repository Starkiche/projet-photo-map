<template>
  <div class="legal-page">
    <PmIconBtn :icon="mdiArrowLeft" label="Retour" size="lg" variant="frost" class="legal-back" @click="goBack" />
    <div class="legal-hero pa-6 pa-md-10 text-center">
      <v-icon :icon="mdiEmailFastOutline" size="32" color="primaryText" class="mb-3" />
      <BaseTypography :variant="ITypographyVariant.h1" text="Contact" class="font-weight-bold d-block mb-3" />
      <BaseTypography
        :variant="ITypographyVariant.h2"
        text="Une question, une suggestion, un bug à signaler ? On vous lit."
        class="d-block text-medium-emphasis legal-subtitle"
      />
    </div>

    <v-row class="pa-6 pa-md-10 pt-0" justify="center">
      <v-col cols="12" sm="10" md="8" lg="6">
        <v-card rounded="lg" flat border class="pa-8 text-center">
          <v-icon :icon="mdiEmail" size="32" color="primaryText" class="mb-3" />
          <BaseTypography :variant="ITypographyVariant.h3" text="Par e-mail" class="font-weight-bold d-block mb-2" />
          <BaseTypography
            :variant="ITypographyVariant.body2"
            text="C'est le moyen le plus direct pour nous joindre — on répond généralement sous quelques jours."
            class="text-medium-emphasis mb-4"
          />
          <PmBtn size="lg" text="photomapdev@proton.me" :icon="mdiEmail" href="mailto:photomapdev@proton.me" />
        </v-card>
      </v-col>
    </v-row>
  </div>
</template>

<script setup lang="ts">
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { mdiArrowLeft, mdiEmail, mdiEmailFastOutline } from '@mdi/js'
import { onMounted } from 'vue'
import { useLoaderStore } from '@/stores/loaderStore'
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
</style>
