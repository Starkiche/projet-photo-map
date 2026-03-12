<template>
  <BaseDialog :fullscreen="false" :transparent="false">
    <template #dialog-title>
      <BaseTypography :variant="ITypographyVariant.h3" text="Supprimer les informations du lieu" class="font-weight-bold" />
    </template>

    <template #dialog-text>
      <BaseTypography
        :variant="ITypographyVariant.body1"
        :text="`Êtes-vous sûr de vouloir supprimer les informations de ${props.lieu.nom} ? Cette action est irréversible.`"
      />
    </template>

    <template #dialog-actions>
      <BaseBtnPrimary variant="outlined" text="Annuler" @click="close()" />
      <BaseBtnPrimary text="Supprimer" color="error" :loading="isLoading" @click="submit()" />
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
import type { ILieu } from '@/interfaces/ILieu'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import useModalStore from '@/stores/modalStore'
import { useDeleteLieu } from '@/composables/lieux/useDeleteLieu'

interface IProps {
  lieu: ILieu
  onDeleted?: () => void
}

const props = defineProps<IProps>()

const { close } = useModalStore()
const { removeLieu, isLoading } = useDeleteLieu()

const submit = async () => {
  await removeLieu(props.lieu.id)
  props.onDeleted?.()
  close()
}
</script>
