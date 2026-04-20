<template>
  <BaseDialog :fullscreen="false" :transparent="false">
    <template #dialog-title>
      <BaseTypography
        :variant="ITypographyVariant.h3"
        text="Êtes-vous sûr de vouloir supprimer cette photo ?"
        class="font-weight-bold"
      />
    </template>

    <template #dialog-actions>
      <BaseBtnPrimary class="my-2" variant="outlined" text="Annuler" @click="close()" />
      <BaseBtnPrimary class="ma-2" text="Confirmer" @click="confirm()" />
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
import BaseDialog from '@/components/ui-kit/containment/BaseDialog.vue'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { useDeletePhoto } from '@/composables/photos/useDeletePhoto'
import type { IPhoto } from '@/interfaces/IPhoto'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import useModalStore from '@/stores/modalStore'

interface IProps {
  photo: IPhoto
  folder: string
  onDeleted?: (photo: IPhoto) => void
}
const props = withDefaults(defineProps<IProps>(), {})

const { close } = useModalStore()

const { deletePhoto } = useDeletePhoto()

const confirm = async () => {
  await deletePhoto(props.photo, props.folder)
  props.onDeleted?.(props.photo)
  close()
}
</script>

<style scoped></style>
