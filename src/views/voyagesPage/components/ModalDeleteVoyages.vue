<template>
  <BaseDialog :fullscreen="false" card-class="rounded-xl">
    <template #dialog-text>
      <div class="delete-voyages-content">
        <div class="delete-voyages-icon">
          <v-icon :icon="mdiTrashCanOutline" size="24" color="error" />
        </div>
        <BaseTypography
          :text="`Supprimer ${remaining.length} albums ?`"
          :variant="ITypographyVariant.h3"
          class="font-weight-bold text-center mb-2"
        />
        <BaseTypography
          text="Les albums et toutes leurs photos seront supprimés."
          :variant="ITypographyVariant.body2"
          class="text-medium-emphasis text-center mb-4"
        />
        <ul class="delete-voyages-list">
          <li v-for="voyage in remaining" :key="voyage.id">{{ voyage.title }}</li>
        </ul>
        <div class="delete-voyages-warning">
          <v-icon :icon="mdiAlertOutline" size="16" color="error" class="flex-shrink-0" />
          <BaseTypography
            text="Attention, cette suppression est définitive."
            :variant="ITypographyVariant.caption"
            text-color="error"
            class="font-weight-semiBold"
          />
        </div>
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
import BaseDialog from '@/components/ui-kit/containment/BaseDialog.vue'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { useDeleteVoyage } from '@/composables/voyages/useDeleteVoyage'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import useModalStore from '@/stores/modalStore'
import { mdiAlertOutline, mdiTrashCanOutline } from '@mdi/js'
import { ref } from 'vue'
import type { IVoyage } from '../interfaces/IVoyage'

interface IProps {
  voyages: IVoyage[]
  // Appelé avec les identifiants réellement supprimés (même si une suppression a échoué en cours de route).
  onDeleted?: (ids: number[]) => void
}
const props = defineProps<IProps>()

const { close } = useModalStore()
const { deleteVoyage, isLoading } = useDeleteVoyage()

// Albums restant à supprimer : en cas d'échec en cours de route, un nouvel essai ne reprend que ceux-là.
const remaining = ref<IVoyage[]>([...props.voyages])

const confirm = async () => {
  const deleted: number[] = []
  try {
    for (const voyage of remaining.value) {
      await deleteVoyage(voyage.id, voyage.title)
      deleted.push(voyage.id)
      remaining.value = remaining.value.filter((v) => v.id !== voyage.id)
    }
    close()
  } catch {
    // Erreur déjà affichée via toast par le composable — modal laissée ouverte pour réessayer.
  } finally {
    if (deleted.length) props.onDeleted?.(deleted)
  }
}
</script>

<style scoped>
.delete-voyages-content {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 32px 28px 28px;
  width: 380px;
  max-width: 100%;
}

.delete-voyages-icon {
  width: 64px;
  height: 64px;
  border-radius: 50%;
  background: rgba(var(--v-theme-error), var(--pm-alpha-12));
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 16px;
}

.delete-voyages-list {
  width: 100%;
  max-height: 120px;
  margin: 0 0 12px;
  padding-left: 20px;
  overflow-y: auto;
  font-size: var(--pm-text-md);
}

.delete-voyages-warning {
  display: flex;
  align-items: center;
  gap: 8px;
  background: rgba(var(--v-theme-error), var(--pm-alpha-8));
  border-radius: var(--pm-radius-sm);
  padding: 10px 14px;
  width: 100%;
}
</style>
