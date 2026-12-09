<template>
  <div class="trip-invite">
    <!-- Invitation à un voyage (compte invité, pas encore accepté) : accepter pour pouvoir le
         modifier ; refuser le retire du voyage (inscriptions et fichiers joints compris). -->
    <v-avatar size="40" color="primary" class="flex-shrink-0">
      <v-img alt="" v-if="owner?.avatarUrl" :src="owner.avatarUrl" cover />
      <span v-else class="text-white font-weight-bold">{{ (owner?.displayName ?? '?').charAt(0).toUpperCase() }}</span>
    </v-avatar>
    <div class="trip-invite__text">
      <template v-if="!confirmingDecline">
        <strong>{{ owner?.displayName ?? 'On' }} t'invite à ce voyage.</strong>
        <span>Accepte pour pouvoir le modifier avec les autres participants.</span>
      </template>
      <template v-else>
        <strong>Refuser l'invitation ?</strong>
        <span>Tu seras retiré du voyage, des adresses et billets où tu étais inscrit, et tes billets joints seront supprimés.</span>
      </template>
    </div>
    <div class="trip-invite__actions">
      <template v-if="!confirmingDecline">
        <PmBtn variant="outline" size="sm" text="Refuser" :disabled="isBusy" @click="confirmingDecline = true" />
        <PmBtn size="sm" text="Accepter" :loading="isBusy" @click="respond(true)" />
      </template>
      <template v-else>
        <PmBtn variant="text" size="sm" text="Annuler" :disabled="isBusy" @click="confirmingDecline = false" />
        <PmBtn tone="danger" size="sm" text="Refuser" :loading="isBusy" @click="respond(false)" />
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import type { ITripParticipant } from '@/views/tripPlansPage/interfaces/ITripPlan'
import { computed, ref } from 'vue'

const props = defineProps<{ participants: ITripParticipant[]; onRespond: (accept: boolean) => Promise<void> }>()

const owner = computed(() => props.participants.find((p) => p.role === 'owner'))
const confirmingDecline = ref(false)
const isBusy = ref(false)

const respond = async (accept: boolean) => {
  isBusy.value = true
  try {
    await props.onRespond(accept)
  } finally {
    isBusy.value = false
  }
}
</script>

<style scoped>
.trip-invite {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px 14px;
  margin-bottom: 16px;
  padding: 14px 16px;
  border-radius: var(--pm-radius-lg);
  background: rgba(var(--v-theme-primary), var(--pm-alpha-8));
  border: 1px solid rgba(var(--v-theme-primary), var(--pm-alpha-35));
}

.trip-invite__text {
  flex: 1 1 260px;
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: var(--pm-text-md);
}

.trip-invite__text span {
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-75));
}

.trip-invite__actions {
  display: flex;
  gap: 8px;
  margin-left: auto;
}
</style>
