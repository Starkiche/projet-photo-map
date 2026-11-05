<template>
  <!-- Boutons de suivi du profil d'un autre, à droite du nom (cf. HomeProfileHeader, slot `actions`).
       Les compteurs abonnés / abonnements sont sous le nom ; photos, adresses… dans « En chiffres ». -->
  <div class="follow-actions">
    <PmBtn v-if="followStatus === 'none'" :text="isPrivate ? 'Demander à suivre' : 'Suivre'" :icon="mdiAccountPlusOutline" :loading="isLoading" @click="$emit('toggle-follow')" />
    <PmBtn variant="outline" v-else-if="followStatus === 'pending'" text="Demande envoyée · Annuler" :loading="isLoading" @click="$emit('toggle-follow')" />
    <template v-else>
      <PmBtn variant="outline" text="Abonné" :icon="mdiCheck" :loading="isLoading" title="Ne plus suivre" @click="$emit('toggle-follow')" />
      <FollowNotificationBell :username="username" />
    </template>
  </div>
</template>

<script setup lang="ts">
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import FollowNotificationBell from './FollowNotificationBell.vue'
import type { FollowStatus } from '@/services/usersService'
import { mdiAccountPlusOutline, mdiCheck } from '@mdi/js'

defineProps<{
  username: string
  followStatus: FollowStatus
  isPrivate: boolean
  isLoading: boolean
}>()

defineEmits<{ 'toggle-follow': [] }>()
</script>

<style scoped>
.follow-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.follow-actions :deep(.v-btn) {
  border-radius: var(--pm-radius-pill);
}
</style>
