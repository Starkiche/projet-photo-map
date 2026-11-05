<template>
  <BaseDialog :fullscreen="false" card-class="rounded-xl">
    <template #dialog-text>
      <div class="confirm-unfollow-content">
        <div class="confirm-unfollow-icon">
          <v-icon :icon="mdiAccountMinusOutline" size="24" color="error" />
        </div>
        <BaseTypography
          :text="`Ne plus suivre ${displayName} ?`"
          :variant="ITypographyVariant.h3"
          class="font-weight-bold text-center mb-2"
        />
        <BaseTypography
          text="Vous ne verrez plus son contenu réservé à ses abonnés."
          :variant="ITypographyVariant.body2"
          class="text-medium-emphasis text-center"
        />
        <div class="d-flex ga-3 w-100 mt-6">
          <PmBtn variant="outline" class="flex-grow-1" text="Annuler" :disabled="isLoading" @click="close()" />
          <PmBtn tone="danger" class="flex-grow-1" text="Ne plus suivre" :loading="isLoading" @click="confirm()" />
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

// `close()` dépile la modale précédente (la liste des abonnements), ce qui la remonte à neuf et
// relance son propre chargement — attendre ici que le désabonnement soit bien parti avant de
// fermer évite que ce rechargement ne parte trop tôt et affiche encore l'utilisateur qu'on vient
// de quitter (retrouvé en testant : sans ce await, la ligne restait visible dans la liste).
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
.confirm-unfollow-content {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 32px 28px 28px;
  width: 380px;
  max-width: 100%;
}

.confirm-unfollow-icon {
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
