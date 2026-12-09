<template>
  <!-- Notifications pas encore activées sur cet appareil : rappel sur l'accueil après la fenêtre
       d'invitation (cf. usePushInvite.ts). Masquable 7 jours. -->
  <div v-if="showBanner" class="push-banner" role="region" aria-label="Activer les notifications">
    <v-icon :icon="mdiBellRingOutline" size="20" class="push-banner__icon" />
    <div class="push-banner__text">
      <strong>Activez les notifications</strong> pour ne rien manquer : likes, commentaires, invitations et défi du jour.
    </div>
    <PmBtn size="sm" text="Activer" :loading="enabling" class="flex-shrink-0" @click="enable()" />
    <PmIconBtn :icon="mdiClose" label="Masquer" size="sm" class="flex-shrink-0" @click="dismissBanner()" />
  </div>
</template>

<script setup lang="ts">
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import { usePushInvite } from '@/composables/notifications/usePushInvite'
import { mdiBellRingOutline, mdiClose } from '@mdi/js'
import { onMounted } from 'vue'

const { showBanner, enabling, check, enable, dismissBanner } = usePushInvite()

onMounted(() => void check())
</script>

<style scoped>
.push-banner {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 12px 0 0;
  padding: 10px 10px 10px 14px;
  border-radius: var(--pm-radius-lg);
  background: rgba(var(--v-theme-primary), var(--pm-alpha-8));
  border: 1px solid rgba(var(--v-theme-primary), var(--pm-alpha-35));
  color: rgb(var(--v-theme-on-surface));
  font-size: var(--pm-text-md);
  line-height: 1.4;
}

.push-banner__icon {
  color: rgb(var(--v-theme-primaryText));
  flex-shrink: 0;
}

.push-banner__text {
  flex: 1;
  min-width: 0;
}
</style>
