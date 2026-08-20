<template>
  <div class="d-flex flex-column align-center ga-4 py-4">
    <v-card variant="tonal" color="primary" rounded="lg" class="d-flex align-stretch flex-wrap justify-center stats-card">
      <div class="stat-item">
        <v-icon :icon="mdiPanoramaVariantOutline" size="20" color="primary" />
        <BaseTypography :variant="ITypographyVariant.h4" :text="String(voyageCount)" class="stat-number" />
        <BaseTypography :variant="ITypographyVariant.caption" :text="voyageCount === 1 ? 'album' : 'albums'" class="stat-label" />
      </div>
      <v-divider vertical class="my-2" />
      <div class="stat-item">
        <v-icon :icon="mdiSilverwareForkKnife" size="20" color="primary" />
        <BaseTypography :variant="ITypographyVariant.h4" :text="String(addressCount)" class="stat-number" />
        <BaseTypography :variant="ITypographyVariant.caption" :text="addressCount === 1 ? 'adresse' : 'adresses'" class="stat-label" />
      </div>
      <v-divider vertical class="my-2" />
      <div class="stat-item">
        <v-icon :icon="mdiAccountGroup" size="20" color="primary" />
        <BaseTypography :variant="ITypographyVariant.h4" :text="String(followerCount)" class="stat-number" />
        <BaseTypography :variant="ITypographyVariant.caption" :text="followerCount === 1 ? 'abonné' : 'abonnés'" class="stat-label" />
      </div>
      <v-divider vertical class="my-2" />
      <div class="stat-item">
        <v-icon :icon="mdiAccountArrowRightOutline" size="20" color="primary" />
        <BaseTypography :variant="ITypographyVariant.h4" :text="String(followingCount)" class="stat-number" />
        <BaseTypography :variant="ITypographyVariant.caption" :text="followingCount === 1 ? 'abonnement' : 'abonnements'" class="stat-label" />
      </div>
    </v-card>

    <div v-if="showFollowButton || showFriendshipControls" class="d-flex align-center flex-wrap justify-center ga-2">
      <BaseBtnPrimary
        v-if="showFollowButton"
        :text="isFollowing ? 'Ne plus suivre' : 'Suivre'"
        :variant="isFollowing ? 'outlined' : 'flat'"
        :loading="isLoading"
        size="small"
        @click="$emit('toggle-follow')"
      />

      <template v-if="showFriendshipControls">
        <BaseBtnPrimary
          v-if="friendshipStatus === 'none'"
          text="Ajouter en ami"
          variant="flat"
          :loading="friendshipLoading"
          size="small"
          @click="$emit('send-friend-request')"
        />
        <BaseBtnPrimary
          v-else-if="friendshipStatus === 'pending_sent'"
          text="Demande envoyée · Annuler"
          variant="outlined"
          :loading="friendshipLoading"
          size="small"
          @click="$emit('cancel-friend-request')"
        />
        <div v-else-if="friendshipStatus === 'pending_received'" class="d-flex ga-2">
          <BaseBtnPrimary text="Accepter" variant="flat" :loading="friendshipLoading" size="small" @click="$emit('accept-friend-request')" />
          <BaseBtnPrimary text="Refuser" variant="outlined" :loading="friendshipLoading" size="small" @click="$emit('decline-friend-request')" />
        </div>
        <BaseBtnPrimary
          v-else-if="friendshipStatus === 'friends'"
          text="Amis · Retirer"
          variant="outlined"
          :loading="friendshipLoading"
          size="small"
          @click="$emit('remove-friend')"
        />
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import type { FriendshipStatus } from '@/services/usersService'
import { mdiAccountArrowRightOutline, mdiAccountGroup, mdiPanoramaVariantOutline, mdiSilverwareForkKnife } from '@mdi/js'

defineProps<{
  voyageCount: number
  addressCount: number
  followerCount: number
  followingCount: number
  isFollowing: boolean
  isLoading: boolean
  showFollowButton: boolean
  friendshipStatus: FriendshipStatus
  friendshipLoading: boolean
  showFriendshipControls: boolean
}>()

defineEmits<{
  'toggle-follow': []
  'send-friend-request': []
  'cancel-friend-request': []
  'accept-friend-request': []
  'decline-friend-request': []
  'remove-friend': []
}>()
</script>

<style scoped>
.stats-card {
  padding: 12px 4px;
}

.stat-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding: 4px 28px;
  min-width: 92px;
}

.stat-number {
  font-weight: 700;
  line-height: 1.1;
}

.stat-label {
  text-transform: uppercase;
  letter-spacing: 0.04em;
  opacity: 0.7;
}

@media (max-width: 600px) {
  .stat-item {
    padding: 4px 16px;
    min-width: 72px;
  }
}
</style>
