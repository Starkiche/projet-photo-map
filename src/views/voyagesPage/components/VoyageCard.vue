<template>
  <!-- Wrapper livre -->
  <div class="book-wrapper mx-auto" :style="{ maxWidth: (props.maxWidth ?? 400) + 'px', ...spineVars }">
    <!-- Spine -->
    <div class="book-spine">
      <div
        v-if="isAuthenticated && !isVoyageConsultPage"
        class="spine-edit-btn"
        @click.stop="openSpineModal"
      >
        <v-icon :icon="mdiPalette" size="14" color="white" />
      </div>
    </div>

    <!-- Corps du livre -->
    <div class="book-body">
      <div class="book-page3" />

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

      <v-card class="voyage-card d-flex flex-column" :class="{ border: !isVoyageConsultPage }" :style="props.minHeight ? { minHeight: props.minHeight + 'px' } : {}">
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
          <div v-if="props.cardInfos.locations?.length" class="d-flex flex-wrap" style="gap: 4px 4px">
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

          <v-btn v-if="!isVoyageConsultPage" :color="localSpineColor || 'primary'" variant="flat" block rounded="lg" @click="goToVoyagePage">
            <BaseTypography
              text="Ouvrir l'album"
              :variant="ITypographyVariant.body2"
              text-color="white"
              class="font-weight-semiBold"
            />
          </v-btn>

          <BookOpenOverlay
            v-if="showBookOverlay"
            :picture="imageSrc"
            :title="props.cardInfos.title"
            :country="props.cardInfos.country"
            :dates="getDatesRange()"
            :spine-color="localSpineColor"
            @done="onBookAnimationDone"
          />

          <BaseBtnPrimary
            v-if="isVoyageConsultPage"
            class="justify-center"
            :color="localSpineColor || 'primary'"
            :prepend-icon="mdiKeyboardReturn"
            text="Retourner à la liste des voyages"
            @click="goToVoyagesList()"
          />
        </div>
      </v-card>
    </div><!-- book-body -->
  </div><!-- book-wrapper -->
</template>

<script setup lang="ts">
import noPhotoImg from '@/assets/images/no-photo.png'
import BookOpenOverlay from './BookOpenOverlay.vue'
import ModalSpineCustomizer from './ModalSpineCustomizer.vue'
import { SPINE_PATTERNS } from '../constants/spinePatterns'
import { useDeleteVoyage } from '@/composables/voyages/useDeleteVoyage'
import { formatPhotoDate } from '@/helpers/Date.helper'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import router from '@/router'
import RouteName from '@/router/RouteName'
import { useFilterVoyagesStore } from '@/stores/filterVoyagesStore'
import useModalStore from '@/stores/modalStore'
import { mdiChevronDown, mdiChevronUp, mdiClose, mdiKeyboardReturn, mdiMinus, mdiPalette, mdiPlus } from '@mdi/js'
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useDisplay } from 'vuetify'
import type { IVoyage } from '../interfaces/IVoyage'
import { useAuthStore } from '@/stores/authStore'

interface IProps {
  cardInfos?: IVoyage
  hidePicture?: boolean
  imageHeight?: number
  maxWidth?: number
  minHeight?: number
}

const emit = defineEmits<{ 'image-settled': []; 'voyage-updated': [voyage: IVoyage] }>()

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

const { mobile } = useDisplay()
const { setSelectedVoyage } = useFilterVoyagesStore()
const { open } = useModalStore()
const route = useRoute()
const { deleteVoyage, isLoading } = useDeleteVoyage()
const authStore = useAuthStore()
const isAuthenticated = computed(() => authStore.isAuthenticated)

const isVoyageConsultPage = computed(() => route.name === RouteName.VOYAGE_CONSULT)

const localSpineColor = ref<string | undefined>(props.cardInfos.spineColor)
const localSpinePattern = ref<string | undefined>(props.cardInfos.spinePattern)

watch(() => props.cardInfos.spineColor, (v) => { localSpineColor.value = v })
watch(() => props.cardInfos.spinePattern, (v) => { localSpinePattern.value = v })

const spineVars = computed(() => {
  const pattern = SPINE_PATTERNS.find(p => p.key === localSpinePattern.value)
  return {
    '--spine-color': localSpineColor.value || 'rgb(var(--v-theme-primary))',
    '--spine-pattern': pattern?.backgroundImage || 'none',
    '--spine-bg-size': pattern?.backgroundSize || 'auto'
  }
})

const openSpineModal = () => {
  open({
    component: ModalSpineCustomizer,
    componentProps: {
      voyage: { ...props.cardInfos, spineColor: localSpineColor.value, spinePattern: localSpinePattern.value },
      onUpdated: (updatedVoyage: IVoyage) => {
        localSpineColor.value = updatedVoyage.spineColor
        localSpinePattern.value = updatedVoyage.spinePattern
        emit('voyage-updated', updatedVoyage)
      }
    }
  })
}

const show = ref<boolean>(false)
const showAllParticipants = ref<boolean>(false)
const imageFailed = ref<boolean>(false)
const showBookOverlay = ref<boolean>(false)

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
  if (!mobile.value) {
    showBookOverlay.value = true
  } else {
    await router.push({ name: RouteName.VOYAGE_CONSULT, params: { folder: props.cardInfos.folder } })
  }
}

const onBookAnimationDone = async () => {
  showBookOverlay.value = false
  await router.push({
    name: RouteName.VOYAGE_CONSULT,
    params: { folder: props.cardInfos.folder }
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
/* ── Wrapper livre ─────────────────────────────── */
.book-wrapper {
  display: flex;
  align-items: stretch;
  filter: drop-shadow(3px 6px 14px rgba(0, 0, 0, 0.18));
  transition: transform 0.2s ease, filter 0.2s ease;
  padding-right: 18px;
  padding-bottom: 18px;
}

.book-wrapper:hover {
  transform: translateY(-3px);
  filter: drop-shadow(5px 10px 22px rgba(0, 0, 0, 0.28));
}

/* ── Tranche / spine ───────────────────────────── */
.book-spine {
  width: 22px;
  flex-shrink: 0;
  border-radius: 6px 0 0 0;
  background-color: var(--spine-color, rgb(var(--v-theme-primary)));
  background-image: var(--spine-pattern, none), linear-gradient(to right, rgba(0, 0, 0, 0.45), rgba(0, 0, 0, 0.08));
  background-size: var(--spine-bg-size, auto), auto;
  background-repeat: repeat, no-repeat;
  box-shadow: 0 2px 0 rgba(0, 0, 0, 0.55);
  position: relative;
  z-index: 2;
}

.book-spine::after {
  content: '';
  position: absolute;
  bottom: -18px;
  left: 0;
  right: 0;
  height: 18px;
  border-radius: 0 0 0 6px;
  background-color: var(--spine-color, rgb(var(--v-theme-primary)));
  background-image: linear-gradient(to right, rgba(0, 0, 0, 0.7), rgba(0, 0, 0, 0.4));
  z-index: 2;
}

.spine-edit-btn {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  opacity: 0;
  transition: opacity 0.2s;
  cursor: pointer;
  background: rgba(0, 0, 0, 0.35);
  border-radius: 50%;
  width: 22px;
  height: 22px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.book-wrapper:hover .spine-edit-btn {
  opacity: 1;
}

/* ── Corps ─────────────────────────────────────── */
.book-body {
  flex: 1;
  position: relative;
  min-width: 0;
}

/* Page 1 — la plus éloignée */
.book-body::after {
  content: '';
  position: absolute;
  top: 18px;
  left: 0;
  right: -18px;
  bottom: -18px;
  background: #bfb89e;
  border-radius: 0 6px 6px 0;
  border-left: 1.5px solid var(--spine-color, rgb(var(--v-theme-primary)));
  border-right: 1.5px solid var(--spine-color, rgb(var(--v-theme-primary)));
  border-bottom: 1.5px solid var(--spine-color, rgb(var(--v-theme-primary)));
  z-index: 0;
}

/* Page 2 — milieu */
.book-body::before {
  content: '';
  position: absolute;
  top: 10px;
  left: 0;
  right: -11px;
  bottom: -11px;
  background: #d4ccb0;
  border-radius: 0 6px 6px 0;
  border-left: 1.5px solid var(--spine-color, rgb(var(--v-theme-primary)));
  z-index: 1;
}

/* Page 3 — juste derrière la couverture */
.book-page3 {
  position: absolute;
  top: 4px;
  left: 0;
  right: -5px;
  bottom: -5px;
  background: #e6e0ca;
  border-radius: 0 6px 6px 0;
  border-left: 1.5px solid var(--spine-color, rgb(var(--v-theme-primary)));
  z-index: 1;
}

/* ── Couverture (v-card) ───────────────────────── */
.voyage-card {
  position: relative;
  z-index: 2;
  border-radius: 0 10px 10px 0 !important;
  overflow: hidden;
  border: 1.5px solid var(--spine-color, rgb(var(--v-theme-primary))) !important;
  background-color: #ffffff !important;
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
  border-radius: 0 10px 0 0;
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
