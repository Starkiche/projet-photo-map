<template>
  <BaseDialog :fullscreen="false" card-class="rounded-xl">
    <template #dialog-text>
      <div class="confirm-remove-follower-content">
        <div class="confirm-remove-follower-icon">
          <v-icon :icon="mdiAccountMinusOutline" size="28" color="error" />
        </div>
        <BaseTypography
          :text="`Retirer ${displayName} de vos abonnés ?`"
          :variant="ITypographyVariant.h3"
          class="font-weight-bold text-center mb-2"
        />
        <BaseTypography
          text="Cette personne ne vous suivra plus et devra refaire une demande pour vous suivre à nouveau."
          :variant="ITypographyVariant.body2"
          class="text-medium-emphasis text-center"
        />
        <div class="d-flex ga-3 w-100 mt-6">
          <PmBtn variant="outline" class="flex-grow-1" text="Annuler" :disabled="isLoading" @click="close()" />
          <PmBtn tone="danger" class="flex-grow-1" text="Retirer" :loading="isLoading" @click="confirm()" />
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
import { mdiAccountMinusOutline } from '@mdi/js'
import { ref } from 'vue'

interface IProps {
  displayName: string
  onConfirmed: () => void | Promise<void>
}
const props = defineProps<IProps>()

const { close } = useModalStore()
const isLoading = ref(false)

// Même précaution que ModalConfirmUnfollow.vue : close() dépile la modale précédente (la liste
// des abonnés) et la remonte à neuf, relançant son propre chargement — attendre la fin de l'action
// avant de fermer évite que ce rechargement ne parte trop tôt et affiche encore la personne qu'on
// vient de retirer.
const confirm = async () => {
  isLoading.value = true
  try {
    await props.onConfirmed()
  } finally {
    isLoading.value = false
  }
  close()
}
</script>

<style scoped>
.confirm-remove-follower-content {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 32px 28px 28px;
  width: 380px;
  max-width: 100%;
}

.confirm-remove-follower-icon {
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
