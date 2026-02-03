<template>
  <v-card class="mx-auto" max-width="400">
    <v-img class="align-end text-white" height="200" src="https://cdn.vuetifyjs.com/images/cards/docks.jpg" cover>
      <v-card-title>
        <BaseTypography
          class="text-black300 font-weight-bold"
          :text="props.cardInfos.title"
          :variant="ITypographyVariant.h2"
        />
      </v-card-title>
    </v-img>

    <v-card-subtitle class="pt-4">
      <BaseTypography
        class="text-black300 font-weight-bold"
        :text="props.cardInfos.country"
        :variant="ITypographyVariant.h2"
      />
      <BaseTypography class="text-black300 font-weight-bold" :text="getDatesRange()" :variant="ITypographyVariant.h2" />
    </v-card-subtitle>

    <v-card-text>
      <div>
        <BaseTypography
          class="text-black300 font-weight-bold"
          :text="props.cardInfos.locations"
          :variant="ITypographyVariant.h2"
        />
      </div>

      <div>
        Avec:
        <BaseTypography
          class="text-black300 font-weight-bold"
          :text="props.cardInfos.participants"
          :variant="ITypographyVariant.h2"
        />
      </div>
    </v-card-text>

    <v-card-actions>
      <v-btn color="orange" text="Voir les photos"></v-btn>

      <v-btn v-if="cardInfos.resume" :icon="show ? 'mdi-chevron-up' : 'mdi-chevron-down'" @click="show = !show"></v-btn>
    </v-card-actions>

    <v-expand-transition v-if="cardInfos.resume">
      <div v-show="show">
        <v-divider></v-divider>

        <v-card-text>
          <BaseTypography
            class="text-black300 font-weight-bold"
            :text="props.cardInfos.resume"
            :variant="ITypographyVariant.h2"
          />
        </v-card-text>
      </div>
    </v-expand-transition>
  </v-card>
</template>

<script setup lang="ts">
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import type { IVoyage } from '../composables/useGetDataVoyages'
import { formatPhotoDate } from '@/helpers/Date.helper'
import { ref } from 'vue'

interface IProps {
  cardInfos: IVoyage
}

const props = withDefaults(defineProps<IProps>(), {
  cardInfos: () => ({
    title: 'Titre',
    picture: 'Photo',
    resume: 'Résumé',
    country: 'France',
    locations: [],
    startDate: '',
    endDate: '',
    participants: [],
    biome: []
  })
})

const show = ref<boolean>(false)

const getDatesRange = () => {
  return formatPhotoDate(props.cardInfos.startDate) + ' au ' + formatPhotoDate(props.cardInfos.endDate)
}
</script>
