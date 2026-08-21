<template>
  <div>
    <BaseExpansionPanels :open="true" disabled :hide-actions="true" color="primary" border-color="primary">
      <template #expansion-panel-title>
        <div class="d-flex justify-center align-center w-100">
          <BaseTypography :variant="ITypographyVariant.body1" :text="photo?.title" class="font-weight-semiBold" />
        </div>
      </template>

      <template #expansion-panel-text>
        <div :class="mobile ? '' : 'd-flex ga-4'">
          <div :class="mobile ? '' : 'photo-details-col'">
            <!-- <InfoContainer divider label="Nom:" :value="photo?.title" /> -->
            <InfoContainer v-if="photo?.date" divider label="Date:" :value="formatPhotoDate(photo.date)" />
            <InfoContainer v-if="photo?.time" divider label="Heure" :value="photo?.time" />
            <InfoContainer
              v-if="photo?.cameraModel"
              divider
              label="Modèle d'appareil photo:"
              :value="photo?.cameraModel"
            />
            <InfoContainer v-if="showMap(photo)" :label="getLocationLabel" />
            <div class="mt-2 border rounded-lg" v-if="showMap(photo)">
              <PhotoMap :key="`map-${photo?.id}`" :photos="photo ? [photo] : []" disable-popup />
            </div>
          </div>
          <div v-if="photo?.dbId" :class="mobile ? 'mt-3' : 'photo-social-col'">
            <LikeButton target-type="photo" :target-id="photo.dbId" />
            <CommentThread :key="photo.dbId" target-type="photo" :target-id="photo.dbId" class="mt-2" />
          </div>
        </div>
        <div v-if="isGlobePage || isMainPicturesPage" class="d-flex justify-center w-100 mt-2">
          <BaseBtnPrimary
            class="text-decoration-underline"
            text="Accéder à l'album"
            :append-icon="mdiImageMultiple"
            @click="goToVoyagePage()"
          />
        </div>
        <div v-if="!isGlobePage && isAuthenticated" class="d-flex justify-center w-100 my-2">
          <BaseBtnPrimary text="Modifier la photo" :append-icon="mdiPencil" @click="editPhoto(props.photo)" />
        </div>
      </template>
    </BaseExpansionPanels>
  </div>
</template>

<script setup lang="ts">
import InfoContainer from '@/components/app/brand/InfoContainer.vue'
import CommentThread from '@/components/app/social/CommentThread.vue'
import LikeButton from '@/components/app/social/LikeButton.vue'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { formatPhotoDate } from '@/helpers/Date.helper'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import type { IPhoto } from '@/interfaces/IPhoto'
import PhotoMap from '@/components/app/PhotoMap.vue'
import { computed } from 'vue'
import { mdiImageMultiple, mdiPencil } from '@mdi/js'
import RouteName from '@/router/RouteName'
import router from '@/router'
import { useModalStore } from '@/stores/modalStore'
import ModalEditPhoto from '@/views/voyagesPage/components/ModalEditPhoto.vue'
import { useRoute } from 'vue-router'
import { useAuthStore } from '@/stores/authStore'
import { useDisplay } from 'vuetify'
interface IProps {
  isLoading?: boolean
  photo?: IPhoto
  isGlobe?: boolean
}

const route = useRoute()
const modalStore = useModalStore()
const props = defineProps<IProps>()
const photo = computed(() => props.photo)
const { mobile } = useDisplay()

const authStore = useAuthStore()
const isAuthenticated = computed(() => authStore.isAuthenticated)

const isMainPicturesPage = route.name === RouteName.MAIN_PICTURES
const isGlobePage = route.name === RouteName.ALL_PICTURES

// const COMMON_RATIOS = [
//   { label: '1/1', value: 1 },
//   { label: '3/2', value: 3 / 2 },
//   { label: '4/3', value: 4 / 3 },
//   { label: '2/3', value: 2 / 3 },
//   { label: '16/9', value: 16 / 9 },
//   { label: '9/16', value: 9 / 16 }
// ]

const showMap = (photo?: IPhoto): boolean => {
  if (!photo?.latitude || !photo?.longitude || props.isGlobe) {
    return false
  }
  return true
}

// const getClosestRatio = (photo?: IPhoto): string => {
//   if (!photo?.largeurPX || !photo.longueurPX) {
//     return 'unknown'
//   }

//   const w = photo.largeurPX
//   const h = photo.longueurPX

//   // carré
//   if (w === h) {
//     return 'square 1/1'
//   }

//   const orientation = w > h ? 'horizontal' : 'vertical'
//   const ratio = w / h

//   let closest = COMMON_RATIOS[0]
//   let minDiff = Infinity

//   for (const r of COMMON_RATIOS) {
//     const diff = Math.abs(ratio - r.value)
//     if (diff < minDiff) {
//       minDiff = diff
//       closest = r
//     }
//   }

//   return `${orientation} ${closest?.label}`
// }

const goToVoyagePage = async () => {
  const voyageFolder = extractFolderFromPublicId(props.photo?.publicId || '')
  const modalStore = useModalStore()
  modalStore.close()
  await router.push({
    name: RouteName.VOYAGE_CONSULT,
    params: {
      folder: voyageFolder
    }
  })
}

const editPhoto = (photo?: IPhoto) => {
  modalStore.open({
    component: ModalEditPhoto,
    componentProps: {
      photo: photo,
      folder: extractFolderFromPublicId(props.photo?.publicId ?? '')
    }
  })
}

const getLocationLabel = computed(() => {
  return 'Prise de la photo depuis:'
})

/**
 * Extrait le nom du dossier à partir d'un publicId R2 de type 'photos/voyages/<folder>/<uuid>.webp'
 */
const extractFolderFromPublicId = (publicId: string): string => {
  const match = publicId.match(/^photos\/voyages\/([^/]+)/)
  return match && match[1] ? match[1] : ''
}
</script>

<style scoped>
/* Sur PC : détails techniques (date, appareil, carte) à gauche, likes + commentaires à droite,
   plutôt qu'empilés — demande explicite. Sur mobile, le v-if bascule sur un empilement classique
   (colonnes non appliquées), la feuille du bas étant déjà étroite. */
.photo-details-col {
  flex: 1 1 55%;
  min-width: 0;
}

.photo-social-col {
  flex: 1 1 45%;
  min-width: 0;
  border-left: 1px solid rgba(var(--v-theme-on-surface), 0.08);
  padding-left: 16px;
}
</style>
