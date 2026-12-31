<template>
  <BaseDialog :fullscreen="false" card-class="rounded-xl">
    <template #dialog-text>
      <div class="shrink-trip-block-content">
        <div class="shrink-trip-block-icon">
          <v-icon :icon="mdiAlertOutline" size="24" color="error" />
        </div>
        <BaseTypography text="Réduire les dates de ce bloc ?" :variant="ITypographyVariant.h3" class="font-weight-bold text-center mb-2" />
        <BaseTypography :text="warningText" :variant="ITypographyVariant.body2" class="text-medium-emphasis text-center mb-5" />
        <div class="shrink-trip-block-warning">
          <v-icon :icon="mdiAlertOutline" size="16" color="error" class="flex-shrink-0" />
          <BaseTypography text="Cette suppression est définitive." :variant="ITypographyVariant.caption" text-color="error" class="font-weight-semiBold" />
        </div>
        <div class="d-flex ga-3 w-100 mt-6">
          <PmBtn variant="outline" class="flex-grow-1" text="Annuler" @click="close()" />
          <PmBtn tone="danger" class="flex-grow-1" text="Réduire et supprimer" @click="confirm()" />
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
import useModalStore from '@/stores/modalStore'
import { mdiAlertOutline } from '@mdi/js'
import { computed } from 'vue'

const props = defineProps<{ placesCount: number; ticketsCount: number; onConfirm: () => void }>()
const { close } = useModalStore()

const warningText = computed(() => {
  const parts: string[] = []
  if (props.placesCount > 0) parts.push(`${props.placesCount} adresse${props.placesCount > 1 ? 's' : ''}`)
  if (props.ticketsCount > 0) parts.push(`${props.ticketsCount} billet${props.ticketsCount > 1 ? 's' : ''}`)
  return `${parts.join(' et ')} enregistré${props.placesCount + props.ticketsCount > 1 ? 's' : ''} sur les jours retirés seront supprimé${props.placesCount + props.ticketsCount > 1 ? 's' : ''}.`
})

const confirm = () => {
  close()
  props.onConfirm()
}
</script>

<style scoped>
.shrink-trip-block-content {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 32px 28px 28px;
  width: 380px;
  max-width: 100%;
}

.shrink-trip-block-icon {
  width: 64px;
  height: 64px;
  border-radius: 50%;
  background: rgba(var(--v-theme-error), var(--pm-alpha-12));
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 16px;
}

.shrink-trip-block-warning {
  display: flex;
  align-items: center;
  gap: 8px;
  background: rgba(var(--v-theme-error), var(--pm-alpha-8));
  border-radius: var(--pm-radius-sm);
  padding: 10px 14px;
  width: 100%;
}
</style>
