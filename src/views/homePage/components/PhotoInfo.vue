<template>
  <div>
    <BaseExpansionPanels :open="true" disabled :hide-actions="true" color="primary" border-color="primary">
      <template #expansion-panel-title>
        <div class="d-flex justify-center align-center w-100">
          <BaseTypography :variant="ITypographyVariant.body1" :text="photo?.title" class="font-weight-semiBold" />
        </div>
      </template>

      <template #expansion-panel-text>
        <div v-if="!mobile">
          <!-- <InfoContainer divider label="Nom:" :value="photo?.title" /> -->
          <InfoContainer v-if="photo?.date" divider label="Date:" :value="formatPhotoDate(photo.date)" />
          <InfoContainer v-if="photo?.time" divider label="Heure" :value="photo?.time" />
          <InfoContainer
            v-if="photo?.cameraModel"
            divider
            label="Modèle d'appareil photo:"
            :value="photo?.cameraModel"
          />
          <!-- <InfoContainer divider label="Taille en MO:" :value="String(photo?.size)" />
          <InfoContainer
            v-if="photo?.longueurPX"
            divider
            label="Longueur en pixel:"
            :value="String(photo?.longueurPX)"
          />
          <InfoContainer v-if="photo?.largeurPX" divider label="Largeur en pixel:" :value="String(photo?.largeurPX)" />
          <InfoContainer :divider="showMap(photo)" label="Ratio:" :value="getClosestRatio(photo)" /> -->
          <InfoContainer v-if="showMap(photo)" :label="getLocationLabel" />
          <div class="mt-2 border rounded-lg" v-if="showMap(photo)">
            <PhotoMap :key="`map-${photo?.id}`" :photos="photo ? [photo] : []" />
          </div>
        </div>
        <div v-if="isGlobePage || isHomePage" class="d-flex justify-center w-100 mt-2">
          <BaseBtnTertiary
            class="text-decoration-underline"
            color="primary"
            text="Voir le voyage"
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

const { mobile } = useDisplay()
const route = useRoute()
const modalStore = useModalStore()
const props = defineProps<IProps>()
const photo = computed(() => props.photo)

const authStore = useAuthStore()
const isAuthenticated = computed(() => authStore.isAuthenticated)

const isHomePage = route.name === RouteName.HOME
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
  if (props.photo?.type === 'video') {
    return 'Prise de la vidéo depuis:'
  }
  return 'Prise de la photo depuis:'
})

/**
 * Extrait le nom du dossier à partir d'un publicId Cloudinary de type 'photos/voyages/<folder>/<publicId>'
 * @param publicId - Le publicId Cloudinary
 * @returns Le nom du dossier (ex: '2025-12-turin') ou '' si non trouvé
 */
const extractFolderFromPublicId = (publicId: string): string => {
  const match = publicId.match(/^photos\/voyages\/([^/]+)/)
  return match && match[1] ? match[1] : ''
}
</script>
