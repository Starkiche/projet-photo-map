<template>
  <BaseDialog :fullscreen="false" card-class="rounded-xl">
    <template #dialog-text>
      <div class="confirm-logout-content">
        <div class="confirm-logout-icon">
          <v-icon :icon="mdiLogout" size="24" color="error" />
        </div>
        <BaseTypography text="Se déconnecter ?" :variant="ITypographyVariant.h3" class="font-weight-bold text-center mb-2" />
        <BaseTypography
          text="Vous devrez vous reconnecter pour retrouver votre compte."
          :variant="ITypographyVariant.body2"
          class="text-medium-emphasis text-center"
        />
        <div class="d-flex ga-3 w-100 mt-6">
          <PmBtn variant="outline" class="flex-grow-1" text="Annuler" @click="close()" />
          <PmBtn tone="danger" class="flex-grow-1" text="Se déconnecter" @click="confirm()" />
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
import { mdiLogout } from '@mdi/js'

interface IProps {
  onConfirmed: () => void
}
const props = defineProps<IProps>()

const { close } = useModalStore()

const confirm = () => {
  close()
  props.onConfirmed()
}
</script>

<style scoped>
.confirm-logout-content {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 32px 28px 28px;
  width: 380px;
  max-width: 100%;
}

.confirm-logout-icon {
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
