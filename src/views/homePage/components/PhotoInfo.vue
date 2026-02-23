<template>
  <div>
    <BaseExpansionPanels :open="true" disabled :hide-actions="true">
      <template #expansion-panel-title>
        <div class="d-flex justify-space-between align-center w-100">
          <BaseTypography :variant="ITypographyVariant.body2" text="Informations" class="font-weight-semiBold" />
        </div>
      </template>

      <template #expansion-panel-text>
        <LocamInfoContainer divider label="Nom:" :value="photo?.title" />
        <LocamInfoContainer v-if="photo?.date" divider label="Date:" :value="formatPhotoDate(photo.date)" />
        <LocamInfoContainer v-if="photo?.time" divider label="Heure" :value="photo?.time" />
        <LocamInfoContainer
          v-if="photo?.cameraModel"
          divider
          label="Modèle d'appareil photo:"
          :value="photo?.cameraModel"
        />
        <LocamInfoContainer divider label="Taille en MO:" :value="String(photo?.size)" />
        <LocamInfoContainer
          v-if="photo?.longueurPX"
          divider
          label="Longueur en pixel:"
          :value="String(photo?.longueurPX)"
        />
        <LocamInfoContainer
          v-if="photo?.largeurPX"
          divider
          label="Largeur en pixel:"
          :value="String(photo?.largeurPX)"
        />
        <LocamInfoContainer :divider="showMap(photo)" label="Ratio:" :value="getClosestRatio(photo)" />
        <LocamInfoContainer v-if="showMap(photo)" :label="getLocationLabel" />
        <div class="mt-2 border rounded-lg" v-if="showMap(photo)">
          <PhotoMap :key="`map-${photo?.id}`" :is-single-picture="true" :photo="photo" />
        </div>
        <div v-if="props.isGlobe" class="d-flex justify-center w-100">
          <BaseBtnPrimary
            text="Accéder au voyage correspondant"
            :append-icon="mdiImageMultiple"
            @click="goToVoyagePage()"
          />
        </div>
      </template>
    </BaseExpansionPanels>
  </div>
</template>

<script setup lang="ts">
import LocamInfoContainer from '@/components/app/brand/LocamInfoContainer.vue'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { formatPhotoDate } from '@/helpers/Date.helper'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import type { IPhoto } from '@/interfaces/IPhoto'
import PhotoMap from '@/components/app/PhotoMap.vue'
import { computed } from 'vue'
import { mdiImageMultiple } from '@mdi/js'
import RouteName from '@/router/RouteName'
import router from '@/router'
import { useModalStore } from '@/stores/modalStore'

interface IProps {
  isLoading?: boolean
  photo?: IPhoto
  isGlobe?: boolean
}
const props = defineProps<IProps>()
const photo = computed(() => props.photo)

const COMMON_RATIOS = [
  { label: '1/1', value: 1 },
  { label: '3/2', value: 3 / 2 },
  { label: '4/3', value: 4 / 3 },
  { label: '2/3', value: 2 / 3 },
  { label: '16/9', value: 16 / 9 },
  { label: '9/16', value: 9 / 16 }
]

const showMap = (photo?: IPhoto): boolean => {
  if (!photo?.latitude || !photo?.longitude || props.isGlobe) {
    return false
  }
  return true
}

const getClosestRatio = (photo?: IPhoto): string => {
  if (!photo?.largeurPX || !photo.longueurPX) {
    return 'unknown'
  }

  const w = photo.largeurPX
  const h = photo.longueurPX

  // carré
  if (w === h) {
    return 'square 1/1'
  }

  const orientation = w > h ? 'horizontal' : 'vertical'
  const ratio = w / h

  let closest = COMMON_RATIOS[0]
  let minDiff = Infinity

  for (const r of COMMON_RATIOS) {
    const diff = Math.abs(ratio - r.value)
    if (diff < minDiff) {
      minDiff = diff
      closest = r
    }
  }

  return `${orientation} ${closest?.label}`
}

const goToVoyagePage = async () => {
  const voyageFolder = props.photo?.title?.split(' - ')[0]
  const modalStore = useModalStore()
  modalStore.close()
  await router.push({
    name: RouteName.VOYAGE_CONSULT,
    params: {
      folder: voyageFolder
    }
  })
}

const getLocationLabel = computed(() => {
  if (props.photo?.type === 'video') {
    return 'Prise de la vidéo depuis:'
  }
  return 'Prise de la photo depuis:'
})
</script>
