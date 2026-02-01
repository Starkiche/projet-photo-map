<template>
  <BaseDialog>
    <template #dialog-title>
      <BaseTypography :variant="ITypographyVariant.body2" :text="props.photo.title" class="font-weight-semiBold" />
    </template>

    <template #dialog-subtitle>
      <BaseTypography :variant="ITypographyVariant.body1" :text="props.photo.title" class="font-weight-semiBold" />
    </template>

    <template #dialog-text>
      <div class="d-flex flex-row">
        <v-img :src="props.photo.full" max-width="100%" contain />
        <PhotoInfo :photo="props.photo" />
      </div>
    </template>

    <template #dialog-actions>
      <BaseBtnSecondary :prepend-icon="mdiCloseCircleOutline" text="Fermer" @click="$emit('close')" />
    </template>
  </BaseDialog>
</template>

<script lang="ts" setup>
import BaseDialog from '@/components/ui-kit/containment/BaseDialog.vue'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import type { IPhoto } from '@/services/photosService'
import { mdiCloseCircleOutline } from '@mdi/js'
import PhotoInfo from './PhotoInfo.vue'

interface IProps {
  photo: IPhoto
}
const props = defineProps<IProps>()
</script>
