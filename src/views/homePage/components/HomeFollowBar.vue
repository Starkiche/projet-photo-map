<template>
  <div class="d-flex flex-column align-center ga-4 py-4">
    <div class="stats-row">
      <div class="stat-item">
        <BaseTypography :variant="ITypographyVariant.h4" :text="String(voyageCount)" class="stat-number" />
        <BaseTypography :variant="ITypographyVariant.caption" :text="voyageCount === 1 ? 'album' : 'albums'" class="stat-label" />
      </div>
      <div class="stat-item">
        <BaseTypography :variant="ITypographyVariant.h4" :text="String(addressCount)" class="stat-number" />
        <BaseTypography :variant="ITypographyVariant.caption" :text="addressCount === 1 ? 'adresse' : 'adresses'" class="stat-label" />
      </div>
      <div class="stat-item stat-item--clickable" @click="$emit('open-followers')">
        <BaseTypography :variant="ITypographyVariant.h4" :text="String(followerCount)" class="stat-number" />
        <BaseTypography :variant="ITypographyVariant.caption" :text="followerCount === 1 ? 'abonné' : 'abonnés'" class="stat-label" />
      </div>
      <div class="stat-item stat-item--clickable" @click="$emit('open-following')">
        <BaseTypography :variant="ITypographyVariant.h4" :text="String(followingCount)" class="stat-number" />
        <BaseTypography :variant="ITypographyVariant.caption" :text="followingCount === 1 ? 'abonnement' : 'abonnements'" class="stat-label" />
      </div>
    </div>

    <div v-if="showFollowButton" class="follow-btn-wrapper">
      <BaseBtnPrimary
        v-if="followStatus === 'none'"
        :text="isPrivate ? 'Demander à suivre' : 'Suivre'"
        variant="flat"
        block
        :loading="isLoading"
        size="small"
        @click="$emit('toggle-follow')"
      />
      <BaseBtnPrimary
        v-else-if="followStatus === 'pending'"
        text="Demande envoyée · Annuler"
        variant="outlined"
        block
        :loading="isLoading"
        size="small"
        @click="$emit('toggle-follow')"
      />
      <BaseBtnPrimary
        v-else
        text="Ne plus suivre"
        variant="outlined"
        block
        :loading="isLoading"
        size="small"
        @click="$emit('toggle-follow')"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import type { FollowStatus } from '@/services/usersService'

defineProps<{
  voyageCount: number
  addressCount: number
  followerCount: number
  followingCount: number
  followStatus: FollowStatus
  isPrivate: boolean
  isLoading: boolean
  showFollowButton: boolean
}>()

defineEmits<{
  'toggle-follow': []
  'open-followers': []
  'open-following': []
}>()
</script>

<style scoped>
.follow-btn-wrapper {
  width: 100%;
  padding: 0 20px;
}

/* Rangée à plat façon Instagram : plus de carte/cadre ni de grille 2×2, juste 4 colonnes
   séparées par un simple trait vertical fin (::before), pensée pour tenir sur une seule ligne
   même sur mobile (cf. media query : les tailles se resserrent au lieu de passer en grille). */
.stats-row {
  display: flex;
  align-items: stretch;
  justify-content: center;
  width: 100%;
}

.stat-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  padding: 0 20px;
  min-width: 0;
  flex: 1 1 0;
  position: relative;
}

.stat-item:not(:first-child)::before {
  content: '';
  position: absolute;
  left: 0;
  top: 10%;
  bottom: 10%;
  width: 1px;
  background: rgba(var(--v-theme-on-surface), 0.12);
}

.stat-item--clickable {
  cursor: pointer;
}

.stat-number {
  font-weight: 700;
  line-height: 1.1;
  color: rgb(var(--v-theme-primary));
}

.stat-label {
  text-transform: uppercase;
  letter-spacing: 0.04em;
  opacity: 0.6;
  white-space: nowrap;
}

@media (max-width: 600px) {
  .stat-item {
    padding: 0 4px;
  }

  .stat-label {
    font-size: 0.65rem;
  }
}
</style>
