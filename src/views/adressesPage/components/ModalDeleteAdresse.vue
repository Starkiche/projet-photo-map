<template>
  <BaseDialog :fullscreen="false" card-class="rounded-xl">
    <template #dialog-text>
      <div class="delete-adresse-content">
        <div class="delete-adresse-icon">
          <v-icon :icon="mdiTrashCanOutline" size="28" color="error" />
        </div>
        <BaseTypography
          :variant="ITypographyVariant.h3"
          text="Êtes-vous sûr de vouloir supprimer cette adresse ?"
          class="font-weight-bold text-center mb-2"
        />
        <BaseTypography
          text="Cette action est irréversible."
          :variant="ITypographyVariant.body2"
          class="text-medium-emphasis text-center"
        />

        <div class="d-flex ga-3 w-100 mt-6">
          <PmBtn variant="outline" class="flex-grow-1" text="Annuler" @click="close()" />
          <PmBtn tone="danger" class="flex-grow-1" text="Confirmer" @click="confirm()" />
        </div>
      </div>
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import BaseDialog from '@/components/ui-kit/containment/BaseDialog.vue'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { useDeleteAdresse } from '@/composables/adresses/useDeleteAdresse'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import useModalStore from '@/stores/modalStore'
import { mdiTrashCanOutline } from '@mdi/js'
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

<style scoped>
.delete-adresse-content {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 32px 28px 28px;
  width: 380px;
  max-width: 100%;
}

.delete-adresse-icon {
  width: 64px;
  height: 64px;
  border-radius: 50%;
  background: rgba(var(--v-theme-error), var(--pm-alpha-12));
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 16px;
}
</style>
