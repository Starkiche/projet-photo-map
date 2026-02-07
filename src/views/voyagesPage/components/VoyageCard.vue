<template>
  <v-card class="mx-auto d-flex flex-column" max-width="400" style="overflow: visible">
    <div class="d-flex flex-column h-100">
      <v-img
        height="200"
        :src="props.cardInfos.picture"
        cover
        class="align-end"
        style="position: relative; overflow: visible"
      >
        <div
          class="bg-white rounded pa-2"
          style="
            display: inline-block;
            position: absolute;
            bottom: -20px;
            left: 50%;
            transform: translateX(-50%);
            z-index: 1;
          "
        >
          <BaseTypography
            class="text-black font-weight-bold"
            :text="props.cardInfos.title"
            :variant="ITypographyVariant.body1"
          />
        </div>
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
        <v-btn v-if="!isVoyageConsultPage" color="orange" text="Voir les photos" @click="goToVoyagePage"></v-btn>
        <v-btn
          v-if="cardInfos.resume && !isVoyageConsultPage"
          :icon="show ? mdiChevronUp : mdiChevronDown"
          class="ml-auto"
          @click="show = !show"
        ></v-btn>

        <BaseBtnSecondary
          v-if="isVoyageConsultPage"
          class="mx-5 justify-center"
          :prepend-icon="mdiKeyboardReturn"
          text="Retourner à la liste des voyages"
          @click="goToVoyagesList()"
        />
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
import { formatPhotoDate } from '@/helpers/Date.helper'
import { computed, ref } from 'vue'
import { mdiChevronUp, mdiChevronDown, mdiKeyboardReturn } from '@mdi/js'
import router from '@/router'
import RouteName from '@/router/RouteName'
import type { IVoyage } from '../interfaces/IVoyage'
import { useFilterVoyagesStore } from '@/stores/filterVoyagesStore'
import { useRoute } from 'vue-router'

interface IProps {
  cardInfos?: IVoyage
}

const props = withDefaults(defineProps<IProps>(), {
  cardInfos: () => ({
    id: 0,
    folder: 'Dossier',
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

const { setSelectedVoyage } = useFilterVoyagesStore()
const route = useRoute()

const isVoyageConsultPage = computed(() => route.name === RouteName.VOYAGE_CONSULT)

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

const goToVoyagePage = async () => {
  setSelectedVoyage(props.cardInfos)
  const voyageFolder = props.cardInfos.folder
  await router.push({
    name: RouteName.VOYAGE_CONSULT,
    params: {
      folder: voyageFolder
    }
  })
}

const goToVoyagesList = async () => {
  await router.push({
    name: RouteName.VOYAGES
  })
}
</script>
