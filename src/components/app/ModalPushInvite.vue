<template>
  <!-- Invitation à activer les notifications, une fois à l'ouverture de l'app (cf. usePushInvite.ts). -->
  <BaseDialog :fullscreen="false" card-class="rounded-xl">
    <template #dialog-text>
      <div class="push-invite-content">
        <div class="push-invite-icon">
          <v-icon :icon="mdiBellRingOutline" size="24" color="primaryText" />
        </div>
        <BaseTypography text="Activer les notifications ?" :variant="ITypographyVariant.h3" class="font-weight-bold text-center mb-2" />
        <BaseTypography
          text="Soyez prévenu des likes, commentaires et invitations, et recevez chaque matin le défi du jour, même quand PhotoMap est fermé."
          :variant="ITypographyVariant.body2"
          class="text-medium-emphasis text-center"
        />
        <div class="d-flex ga-3 w-100 mt-6">
          <PmBtn variant="outline" class="flex-grow-1" text="Plus tard" @click="close()" />
          <PmBtn class="flex-grow-1" text="Activer" :loading="enabling" @click="onEnable" />
        </div>
      </div>
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import BaseDialog from '@/components/ui-kit/containment/BaseDialog.vue'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { usePushInvite } from '@/composables/notifications/usePushInvite'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import useModalStore from '@/stores/modalStore'
import { mdiBellRingOutline } from '@mdi/js'

const { close } = useModalStore()
const { enabling, enable } = usePushInvite()

const onEnable = async () => {
  await enable()
  close()
}
</script>

<style scoped>
.push-invite-content {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 32px 28px 28px;
  width: 380px;
  max-width: 100%;
}

.push-invite-icon {
  width: 64px;
  height: 64px;
  border-radius: 50%;
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 16px;
}
</style>
