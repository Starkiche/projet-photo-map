<template>
  <v-card
    :class="['mx-auto d-flex flex-column', { border: !isVoyageConsultPage }]"
    :max-width="props.maxWidth ?? 400"
    style="overflow: visible; position: relative"
  >
    <!-- Bouton supprimer en haut à droite -->
    <div
      v-if="!isVoyageConsultPage && isAuthenticated"
      class="d-flex align-center justify-center bg-white rounded-circle elevation-2"
      style="position: absolute; top: 0; right: 0; z-index: 10; width: 40px; height: 40px; cursor: pointer"
      :style="{ opacity: isLoading ? 0.6 : 1, pointerEvents: isLoading ? 'none' : 'auto' }"
      @click="deleteVoyage(props.cardInfos.id, props.cardInfos.title)"
    >
      <v-progress-circular v-if="isLoading" size="24" indeterminate color="primary"></v-progress-circular>
      <v-icon v-else :icon="mdiClose" color="primary" size="24"></v-icon>
    </div>

    <div class="d-flex flex-column h-100">
      <v-img
        v-if="!props.hidePicture"
        :height="props.imageHeight ?? 200"
        :src="imageSrc"
        cover
        eager
        class="align-end"
        style="position: relative; overflow: visible"
        @load="emit('image-settled')"
        @error="handleImageError"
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
            text-align: center;
          "
        >
          <BaseTypography
            class="text-black"
            style="font-weight: bold"
            text-color="primary"
            :text="props.cardInfos.title"
            :variant="ITypographyVariant.body1"
          />
        </div>
      </v-img>

      <v-card-subtitle>
        <BaseTypography
          class="text-black800 font-weight-bold"
          :text="props.cardInfos.country"
          :variant="ITypographyVariant.body1"
        />
        <BaseTypography class="text-black300" :text="getDatesRange()" :variant="ITypographyVariant.body1" />
      </v-card-subtitle>

      <v-card-text>
        <div class="d-flex flex-row">
          <BaseTypography
            class="text-black300 mr-2"
            :text="props.cardInfos.locations.length === 1 ? 'Lieu: ' : 'Lieux: '"
            :variant="ITypographyVariant.body1"
          />
          <BaseTypography
            class="text-black800 font-weight-bold"
            :text="arrayToString(props.cardInfos.locations)"
            :variant="ITypographyVariant.body1"
          />
        </div>

        <div v-if="isAuthenticated" class="d-flex flex-row align-start ga-2">
          <BaseTypography class="text-black300 mr-2" text="Avec: " :variant="ITypographyVariant.body1" />
          <BaseTypography
            class="text-black800 font-weight-bold"
            :text="displayedParticipants"
            :variant="ITypographyVariant.body1"
          />
          <v-icon
            v-if="hasMoreParticipants"
            :icon="mdiPlus"
            @click="showAllParticipants = true"
            class="pa-0 ma-0 ml-1"
          />
          <v-icon v-if="showMinusButton" :icon="mdiMinus" @click="showAllParticipants = false" class="pa-0 ma-0 ml-1" />
        </div>
      </v-card-text>

      <v-card-actions>
        <v-btn v-if="!isVoyageConsultPage" color="primary" text="Voir les photos" @click="goToVoyagePage"></v-btn>
        <v-btn
          v-if="cardInfos.resume && !isVoyageConsultPage"
          :icon="show ? mdiChevronUp : mdiChevronDown"
          class="ml-auto"
          @click="show = !show"
        ></v-btn>

        <BaseBtnPrimary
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
import noPhotoImg from '@/assets/images/no-photo.png'
import { useDeleteVoyage } from '@/composables/voyages/useDeleteVoyage'
import { formatPhotoDate } from '@/helpers/Date.helper'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import router from '@/router'
import RouteName from '@/router/RouteName'
import { useFilterVoyagesStore } from '@/stores/filterVoyagesStore'
import { mdiChevronDown, mdiChevronUp, mdiClose, mdiKeyboardReturn, mdiMinus, mdiPlus } from '@mdi/js'
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import type { IVoyage } from '../interfaces/IVoyage'
import { useAuthStore } from '@/stores/authStore'

interface IProps {
  cardInfos?: IVoyage
  hidePicture?: boolean
  imageHeight?: number
  maxWidth?: number
}

const emit = defineEmits<{ 'image-settled': [] }>()

const props = withDefaults(defineProps<IProps>(), {
  cardInfos: () => ({
    id: 0,
    type: 'voyage',
    folder: 'Dossier',
    title: 'Titre',
    picture: 'Photo',
    resume: 'Résumé',
    country: 'France',
    locations: [],
    startDate: '',
    endDate: '',
    participants: []
  })
})

const { setSelectedVoyage } = useFilterVoyagesStore()
const route = useRoute()
const { deleteVoyage, isLoading } = useDeleteVoyage()
const authStore = useAuthStore()
const isAuthenticated = computed(() => authStore.isAuthenticated)

const isVoyageConsultPage = computed(() => route.name === RouteName.VOYAGE_CONSULT)

const show = ref<boolean>(false)
const showAllParticipants = ref<boolean>(false)
const imageFailed = ref<boolean>(false)

const imageSrc = computed(() => {
  if (imageFailed.value || !props.cardInfos.picture || props.cardInfos.picture === 'Photo') {
    return noPhotoImg
  }
  return props.cardInfos.picture
})

const displayedParticipants = computed(() => {
  const participants = props.cardInfos.participants || []
  if (isVoyageConsultPage.value || showAllParticipants.value || participants.length <= 4) {
    return arrayToString(participants)
  }
  return arrayToString(participants.slice(0, 3)) + ' ...'
})

const hasMoreParticipants = computed(() => {
  return !isVoyageConsultPage.value && !showAllParticipants.value && (props.cardInfos.participants?.length || 0) > 4
})

const showMinusButton = computed(() => {
  return !isVoyageConsultPage.value && showAllParticipants.value && (props.cardInfos.participants?.length || 0) > 4
})

const getDatesRange = () => {
  const startDate = formatPhotoDate(props.cardInfos.startDate)
  const endDate = formatPhotoDate(props.cardInfos.endDate)
  return startDate === endDate ? startDate : startDate + ' au ' + endDate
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

const handleImageError = () => {
  imageFailed.value = true
  emit('image-settled')
}
</script>
