<template>
  <v-card
    class="voyage-card mx-auto d-flex flex-column"
    :style="{ maxWidth: (props.maxWidth ?? 400) + 'px' }"
    :class="{ border: !isVoyageConsultPage }"
    style="overflow: visible; position: relative; border-radius: 12px"
  >
    <!-- Bouton supprimer -->
    <div
      v-if="!isVoyageConsultPage && isAuthenticated"
      class="voyage-card__delete d-flex align-center justify-center bg-white rounded-circle elevation-2"
      :style="{ opacity: isLoading ? 0.6 : 1, pointerEvents: isLoading ? 'none' : 'auto' }"
      @click="deleteVoyage(props.cardInfos.id, props.cardInfos.title)"
    >
      <v-progress-circular v-if="isLoading" size="20" indeterminate color="primary" />
      <v-icon v-else :icon="mdiClose" color="primary" size="20" />
    </div>

    <!-- Hero image avec overlay -->
    <div v-if="!props.hidePicture" class="voyage-card__hero" :style="{ height: (props.imageHeight ?? 220) + 'px' }">
      <v-img
        :src="imageSrc"
        cover
        height="100%"
        class="voyage-card__img"
        eager
        @load="emit('image-settled')"
        @error="handleImageError"
      />
      <div class="voyage-card__overlay">
        <!-- Pays en haut à gauche -->
        <v-chip size="x-small" color="white" variant="elevated" class="voyage-card__country font-weight-semiBold">
          {{ props.cardInfos.country }}
        </v-chip>
        <!-- Titre + dates en bas -->
        <div class="voyage-card__overlay-bottom">
          <BaseTypography
            :text="props.cardInfos.title"
            :variant="ITypographyVariant.h3"
            text-color="white"
            class="font-weight-bold voyage-card__title"
          />
          <BaseTypography
            :text="getDatesRange()"
            :variant="ITypographyVariant.body2"
            text-color="white"
            class="voyage-card__dates"
          />
        </div>
      </div>
    </div>

    <!-- Corps -->
    <div class="pa-3 flex-grow-1 d-flex flex-column ga-2">
      <!-- Lieux -->
      <div v-if="props.cardInfos.locations?.length" class="d-flex flex-wrap gap-1">
        <v-chip
          v-for="loc in props.cardInfos.locations"
          :key="loc"
          size="small"
          color="primary"
          variant="tonal"
          class="font-weight-semiBold mr-1"
        >
          {{ loc }}
        </v-chip>
      </div>

      <!-- Participants -->
      <div v-if="isAuthenticated && props.cardInfos.participants?.length" class="d-flex align-center flex-wrap gap-1">
        <BaseTypography
          text="Avec :"
          :variant="ITypographyVariant.body2"
          class="text-grey-darken-1 font-weight-semiBold mr-1"
        />
        <BaseTypography :text="displayedParticipants" :variant="ITypographyVariant.body2" class="font-weight-bold" />
        <v-icon
          v-if="hasMoreParticipants"
          :icon="mdiPlus"
          size="16"
          class="cursor-pointer"
          @click="showAllParticipants = true"
        />
        <v-icon
          v-if="showMinusButton"
          :icon="mdiMinus"
          size="16"
          class="cursor-pointer"
          @click="showAllParticipants = false"
        />
      </div>

      <!-- Resume toggle -->
      <div v-if="props.cardInfos.resume && !isVoyageConsultPage" class="mt-auto">
        <v-expand-transition>
          <div v-show="show">
            <v-divider class="mb-2" />
            <BaseTypography
              :text="props.cardInfos.resume"
              :variant="ITypographyVariant.body2"
              class="text-grey-darken-2"
            />
          </div>
        </v-expand-transition>
      </div>
    </div>

    <!-- Actions -->
    <div class="pa-3 pt-0 d-flex flex-column ga-2">
      <v-btn
        v-if="props.cardInfos.resume && !isVoyageConsultPage"
        :append-icon="show ? mdiChevronUp : mdiChevronDown"
        variant="text"
        color="grey-darken-1"
        density="compact"
        block
        @click="show = !show"
      >
        <BaseTypography
          :text="show ? 'Masquer le résumé' : 'Voir le résumé'"
          :variant="ITypographyVariant.body2"
          class="text-grey-darken-1"
        />
      </v-btn>

      <v-btn v-if="!isVoyageConsultPage" color="primary" variant="flat" block rounded="lg" @click="goToVoyagePage">
        <BaseTypography
          text="Voir les photos"
          :variant="ITypographyVariant.body2"
          text-color="white"
          class="font-weight-semiBold"
        />
      </v-btn>

      <BaseBtnPrimary
        v-if="isVoyageConsultPage"
        class="justify-center"
        :prepend-icon="mdiKeyboardReturn"
        text="Retourner à la liste des voyages"
        @click="goToVoyagesList()"
      />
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
  return startDate === endDate ? startDate : startDate + ' — ' + endDate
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

<style scoped>
.voyage-card {
  border-radius: 12px;
  overflow: hidden;
  transition:
    box-shadow 0.2s ease,
    transform 0.2s ease;
}

.voyage-card:hover {
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.15) !important;
  transform: translateY(-2px);
}

.voyage-card__delete {
  position: absolute;
  top: 10px;
  right: 10px;
  z-index: 10;
  width: 34px;
  height: 34px;
  cursor: pointer;
}

.voyage-card__hero {
  position: relative;
  overflow: hidden;
  flex-shrink: 0;
  border-radius: 12px 12px 0 0;
}

.voyage-card__img {
  border-radius: 0;
}

.voyage-card__overlay {
  position: absolute;
  inset: 0;
  background: linear-gradient(to bottom, rgba(0, 0, 0, 0.1) 0%, rgba(0, 0, 0, 0) 40%, rgba(0, 0, 0, 0.65) 100%);
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 10px 12px;
}

.voyage-card__country {
  align-self: flex-start;
  font-size: 0.65rem !important;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}

.voyage-card__overlay-bottom {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.voyage-card__title {
  line-height: 1.2 !important;
  text-shadow: 0 1px 4px rgba(0, 0, 0, 0.5);
}

.voyage-card__dates {
  opacity: 0.9;
  text-shadow: 0 1px 3px rgba(0, 0, 0, 0.4);
}
</style>
