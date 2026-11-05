<template>
  <BaseDialog :fullscreen="false" card-class="rounded-xl">
    <!-- Confirmation de la résiliation de l'abonnement Premium (Paramètres › Abonnement). -->
    <template #dialog-text>
      <div class="confirm-cancel-premium">
        <div class="confirm-cancel-premium__icon">
          <v-icon :icon="mdiCrownOutline" size="28" color="error" />
        </div>
        <BaseTypography text="Résilier votre abonnement ?" :variant="ITypographyVariant.h3" class="font-weight-bold text-center mb-2" />
        <BaseTypography
          :text="`Vous restez Premium jusqu'au ${untilLabel}, sans nouveau paiement. Votre compte repassera ensuite à l'offre gratuite : au-delà de 10 Go, vous aurez 15 jours pour faire de la place avant la suppression de vos photos les plus récentes.`"
          :variant="ITypographyVariant.body2"
          class="text-medium-emphasis text-center"
        />
        <div class="d-flex ga-3 w-100 mt-6">
          <PmBtn variant="outline" class="flex-grow-1" text="Garder Premium" @click="close()" />
          <PmBtn tone="danger" class="flex-grow-1" text="Résilier" @click="confirm()" />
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
import { mdiCrownOutline } from '@mdi/js'
import { computed } from 'vue'

const props = defineProps<{ premiumUntil: string; onConfirmed: () => void }>()
const { close } = useModalStore()

const untilLabel = computed(() => new Date(props.premiumUntil).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }))

const confirm = () => {
  close()
  props.onConfirmed()
}
</script>

<style scoped>
.confirm-cancel-premium {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 32px 28px 28px;
  width: 380px;
  max-width: 100%;
}

.confirm-cancel-premium__icon {
  display: grid;
  place-items: center;
  width: 64px;
  height: 64px;
  margin-bottom: 16px;
  border-radius: 50%;
  background: rgba(var(--v-theme-error), var(--pm-alpha-12));
}
</style>
