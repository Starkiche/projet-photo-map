<template>
  <BaseDialog :fullscreen="false" card-class="rounded-xl">
    <template #dialog-text>
      <div class="delete-notes-content">
        <div class="delete-notes-icon">
          <v-icon :icon="mdiNoteRemoveOutline" size="28" color="error" />
        </div>
        <BaseTypography
          text="Supprimer les notes de cet album ?"
          :variant="ITypographyVariant.h3"
          class="font-weight-bold text-center mb-2"
        />
        <BaseTypography
          text="Toutes les notes jour par jour de cet album seront supprimées. Les photos ne sont pas concernées."
          :variant="ITypographyVariant.body2"
          class="text-medium-emphasis text-center mb-5"
        />
        <div class="delete-notes-warning">
          <v-icon :icon="mdiAlertOutline" size="16" color="error" class="flex-shrink-0" />
          <BaseTypography
            text="Attention, cette suppression est définitive."
            :variant="ITypographyVariant.caption"
            class="text-red font-weight-semiBold"
          />
        </div>
        <div class="d-flex ga-3 w-100 mt-6">
          <BaseBtnPrimary
            class="flex-grow-1"
            variant="outlined"
            text="Annuler"
            :disabled="isLoading"
            @click="close()"
          />
          <BaseBtnPrimary class="flex-grow-1" text="Supprimer" color="error" :loading="isLoading" @click="confirm()" />
        </div>
      </div>
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
import BaseDialog from '@/components/ui-kit/containment/BaseDialog.vue'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { useDeleteVoyageNotes } from '@/composables/voyages/useDeleteVoyageNotes'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import useModalStore from '@/stores/modalStore'
import { mdiAlertOutline, mdiNoteRemoveOutline } from '@mdi/js'

interface IProps {
  voyageId: number
  onDeleted?: () => void
}
const props = defineProps<IProps>()

const { close } = useModalStore()
const { deleteVoyageNotes, isLoading } = useDeleteVoyageNotes()

const confirm = async () => {
  try {
    await deleteVoyageNotes(props.voyageId)
    close()
    props.onDeleted?.()
  } catch {
    // Erreur déjà affichée via toast par le composable — modal laissée ouverte pour réessayer.
  }
}
</script>

<style scoped>
.delete-notes-content {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 32px 28px 28px;
  width: 380px;
  max-width: 100%;
}

.delete-notes-icon {
  width: 64px;
  height: 64px;
  border-radius: 50%;
  background: rgba(var(--v-theme-error), var(--pm-alpha-12));
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 16px;
}

.delete-notes-warning {
  display: flex;
  align-items: center;
  gap: 8px;
  background: rgba(var(--v-theme-error), var(--pm-alpha-8));
  border-radius: var(--pm-radius-sm);
  padding: 10px 14px;
  width: 100%;
}
</style>
