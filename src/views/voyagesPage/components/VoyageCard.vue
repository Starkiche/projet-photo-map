<template>
  <v-card class="mx-auto d-flex flex-column" max-width="400">
    <div class="d-flex flex-column h-100">
      <v-img class="align-end text-white" height="200" :src="props.cardInfos.picture" cover>
        <v-card-title>
          <BaseTypography
            class="text-white font-weight-bold"
            :text="props.cardInfos.title"
            :variant="ITypographyVariant.body1"
          />
        </v-card-title>
      </v-img>

      <v-card-subtitle class="pt-4">
        <BaseTypography
          class="text-black800 font-weight-bold"
          :text="props.cardInfos.country"
          :variant="ITypographyVariant.body1"
        />
        <BaseTypography class="text-black300" :text="getDatesRange()" :variant="ITypographyVariant.body1" />
      </v-card-subtitle>

      <v-card-text>
        <div class="d-flex flex-row mb-5">
          <BaseTypography class="text-black300 mr-2" text="Lieux: " :variant="ITypographyVariant.body1" />
          <BaseTypography
            class="text-black800 font-weight-bold"
            :text="arrayToString(props.cardInfos.locations)"
            :variant="ITypographyVariant.body1"
          />
        </div>

        <div class="d-flex flex-row">
          <BaseTypography class="text-black300 mr-2" text="Avec: " :variant="ITypographyVariant.body1" />
          <BaseTypography
            class="text-black800 font-weight-bold"
            :text="arrayToString(props.cardInfos.participants)"
            :variant="ITypographyVariant.body1"
          />
        </div>
      </v-card-text>

      <v-card-actions>
        <v-btn color="orange" text="Voir les photos"></v-btn>
        <v-btn
          v-if="cardInfos.resume"
          :icon="show ? mdiChevronUp : mdiChevronDown"
          class="ml-auto"
          @click="show = !show"
        ></v-btn>
      </v-card-actions>

      <v-expand-transition v-if="cardInfos.resume">
        <div v-show="show">
          <v-divider></v-divider>

          <v-card-text>
            <BaseTypography
              class="text-black300 font-weight-bold"
              :text="props.cardInfos.resume"
              :variant="ITypographyVariant.body1"
            />
          </v-card-text>
        </div>
      </v-expand-transition>
    </div>
  </v-card>
</template>

<script setup lang="ts">
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import type { IVoyage } from '../composables/useGetDataVoyages'
import { formatPhotoDate } from '@/helpers/Date.helper'
import { ref } from 'vue'
import { mdiChevronUp, mdiChevronDown } from '@mdi/js'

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

const arrayToString = (array: string[]): string => {
  if (!array || array.length === 0) {
    return ''
  }
  return array.join(', ')
}
</script>
