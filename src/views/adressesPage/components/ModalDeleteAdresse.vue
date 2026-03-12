<template>
  <BaseDialog :fullscreen="false" :transparent="false">
    <template #dialog-title>
      <BaseTypography
        :variant="ITypographyVariant.h3"
        text="Êtes-vous sûr de vouloir supprimer cette adresse ?"
        class="font-weight-bold"
      />
    </template>

    <template #dialog-text>
      <v-row class="d-flex align-center justify-center mb-3">
        <img
          src="@/assets/images/bin.png"
          class="justify-center"
          id="delete_adresse"
          height="400px"
          alt="delete_adresse"
        />
      </v-row>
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
import { useDeleteAdresse } from '@/composables/adresses/useDeleteAdresse'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import useModalStore from '@/stores/modalStore'
import type { IAdresse } from '../interfaces/IAdresse'

interface IProps {
  adresse: IAdresse
}
const props = withDefaults(defineProps<IProps>(), {})

const { close } = useModalStore()
const { deleteAdresse } = useDeleteAdresse()

const confirm = async () => {
  await deleteAdresse(props.adresse.id)
  close()
}
</script>

<style scoped></style>
