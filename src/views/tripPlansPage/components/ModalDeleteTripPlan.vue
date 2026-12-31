<template>
  <BaseDialog :fullscreen="false" card-class="rounded-xl">
    <template #dialog-text>
      <div class="delete-trip-plan-content">
        <div class="delete-trip-plan-icon">
          <v-icon :icon="mdiTrashCanOutline" size="24" color="error" />
        </div>
        <BaseTypography :text="`Supprimer « ${planTitle} » ?`" :variant="ITypographyVariant.h3" class="font-weight-bold text-center mb-2" />
        <BaseTypography
          text="Le plan, ses blocs, ses lieux et son budget seront supprimés pour tous les participants."
          :variant="ITypographyVariant.body2"
          class="text-medium-emphasis text-center mb-5"
        />
        <div class="delete-trip-plan-warning">
          <v-icon :icon="mdiAlertOutline" size="16" color="error" class="flex-shrink-0" />
          <BaseTypography text="Attention, cette suppression est définitive." :variant="ITypographyVariant.caption" text-color="error" class="font-weight-semiBold" />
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
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { tripPlansService } from '@/services/tripPlansService'
import useModalStore from '@/stores/modalStore'
import useToast from '@/composables/utils/useToast'
import { mdiAlertOutline, mdiTrashCanOutline } from '@mdi/js'
import { ref } from 'vue'

const props = defineProps<{ planId: number; planTitle: string; onDeleted?: () => void }>()

const { close } = useModalStore()
const toast = useToast()
const isLoading = ref(false)

const confirm = async () => {
  isLoading.value = true
  try {
    await tripPlansService.remove(props.planId)
    close()
    props.onDeleted?.()
  } catch (err) {
    toast.displayError({ message: `Erreur lors de la suppression: ${err instanceof Error ? err.message : String(err)}` })
  } finally {
    isLoading.value = false
  }
}
</script>

<style scoped>
.delete-trip-plan-content {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 32px 28px 28px;
  width: 380px;
  max-width: 100%;
}

.delete-trip-plan-icon {
  width: 64px;
  height: 64px;
  border-radius: 50%;
  background: rgba(var(--v-theme-error), var(--pm-alpha-12));
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 16px;
}

.delete-trip-plan-warning {
  display: flex;
  align-items: center;
  gap: 8px;
  background: rgba(var(--v-theme-error), var(--pm-alpha-8));
  border-radius: var(--pm-radius-sm);
  padding: 10px 14px;
  width: 100%;
}
</style>
