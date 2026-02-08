<template>
  <div>
    <BaseExpansionPanels :open="true" disabled :hide-actions="true">
      <template #expansion-panel-title>
        <div class="d-flex justify-space-between align-center w-100">
          <BaseTypography :variant="ITypographyVariant.body2" text="Informations" class="font-weight-semiBold" />
        </div>
      </template>

      <template #expansion-panel-text>
        <LocamInfoContainer divider label="Nom:" :value="props.photo?.title" />
        <LocamInfoContainer v-if="props.photo?.date" divider label="Date:" :value="formatPhotoDate(props.photo.date)" />
        <LocamInfoContainer v-if="props.photo?.time" divider label="Heure" :value="props.photo?.time" />
        <LocamInfoContainer divider label="Modèle d'appareil photo:" :value="props.photo?.cameraModel" />
        <LocamInfoContainer divider label="Taille en MO:" :value="String(props.photo?.size)" />
        <LocamInfoContainer divider label="Longueur en pixel:" :value="String(props.photo?.longueurPX)" />
        <LocamInfoContainer divider label="Largeur en pixel:" :value="String(props.photo?.largeurPX)" />
        <LocamInfoContainer divider label="Ratio:" :value="getClosestRatio(props.photo)" />
        <LocamInfoContainer label="Prise de la photo depuis:" />
        <div class="mt-2 border rounded-lg" v-if="photo?.latitude && photo.longitude">
          <PhotoMap :is-single-picture="true" :photo="photo" />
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
import type { IPhoto } from '@/interfaces/Photo'
import PhotoMap from '@/components/app/PhotoMap.vue'

interface IProps {
  isLoading?: boolean
  photo?: IPhoto
}
const props = defineProps<IProps>()

const COMMON_RATIOS = [
  { label: '1/1', value: 1 },
  { label: '3/2', value: 3 / 2 },
  { label: '4/3', value: 4 / 3 },
  { label: '2/3', value: 2 / 3 },
  { label: '16/9', value: 16 / 9 },
  { label: '9/16', value: 9 / 16 }
]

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
</script>
