<template>
  <BaseDialog :fullscreen="false" card-class="rounded-xl">
    <template #dialog-text>
      <div class="delete-voyage-content">
        <div class="delete-voyage-icon">
          <v-icon :icon="mdiTrashCanOutline" size="24" color="error" />
        </div>
        <BaseTypography
          :text="`Supprimer « ${voyageTitle} » ?`"
          :variant="ITypographyVariant.h3"
          class="font-weight-bold text-center mb-2"
        />
        <BaseTypography
          text="L'album et toutes ses photos seront supprimés."
          :variant="ITypographyVariant.body2"
          class="text-medium-emphasis text-center mb-5"
        />
        <div class="delete-voyage-warning">
          <v-icon :icon="mdiAlertOutline" size="16" color="error" class="flex-shrink-0" />
          <BaseTypography
            text="Attention, cette suppression est définitive."
            :variant="ITypographyVariant.caption"
            text-color="error"
            class="font-weight-semiBold"
          />
        </div>
        <ChallengePhotoNotice v-if="folder" :folder="folder" />
        <div class="d-flex ga-3 w-100 mt-6">
          <PmBtn variant="outline" class="flex-grow-1" text="Annuler" :disabled="isLoading" @click="close()" />
          <PmBtn tone="danger" class="flex-grow-1" text="Supprimer" :loading="isLoading" @click="confirm()" />
        </div>
      </div>
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import ChallengePhotoNotice from '@/components/app/ChallengePhotoNotice.vue'
import BaseDialog from '@/components/ui-kit/containment/BaseDialog.vue'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { useDeleteVoyage } from '@/composables/voyages/useDeleteVoyage'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import useModalStore from '@/stores/modalStore'
import { mdiAlertOutline, mdiTrashCanOutline } from '@mdi/js'

interface IProps {
  voyageId: number
  voyageTitle: string
  // Pour prévenir si une photo de l'album est dans le défi du jour.
  folder?: string
  onDeleted?: () => void
}
const props = defineProps<IProps>()

const { close } = useModalStore()
const { deleteVoyage, isLoading } = useDeleteVoyage()

const confirm = async () => {
  try {
    await deleteVoyage(props.voyageId, props.voyageTitle)
    close()
    props.onDeleted?.()
  } catch {
    // Erreur déjà affichée via toast par le composable — modal laissée ouverte pour réessayer.
  }
}
</script>

<style scoped>
.delete-voyage-content {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 32px 28px 28px;
  width: 380px;
  max-width: 100%;
}

.delete-voyage-icon {
  width: 64px;
  height: 64px;
  border-radius: 50%;
  background: rgba(var(--v-theme-error), var(--pm-alpha-12));
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 16px;
}

.delete-voyage-warning {
  display: flex;
  align-items: center;
  gap: 8px;
  background: rgba(var(--v-theme-error), var(--pm-alpha-8));
  border-radius: var(--pm-radius-sm);
  padding: 10px 14px;
  width: 100%;
}
</style>
