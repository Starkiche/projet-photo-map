<template>
  <v-card
    class="explore-card pa-4"
    :class="{ 'explore-card--me': isMe }"
    :to="{ name: RouteName.USER_PROFILE, params: { username: user.username } }"
  >
    <div class="d-flex align-center ga-3">
      <v-avatar size="56" color="primary">
        <v-img v-if="user.avatarUrl" :src="user.avatarUrl" :alt="displayName" cover />
        <span v-else class="text-h6 font-weight-bold text-white">{{ initial }}</span>
      </v-avatar>
      <div style="min-width: 0">
        <BaseTypography :text="displayName" :variant="ITypographyVariant.body1" class="font-weight-semiBold text-truncate" />
        <BaseTypography
          v-if="user.displayName"
          :text="`@${user.username}`"
          :variant="ITypographyVariant.caption"
          class="text-medium-emphasis"
        />
      </div>
    </div>
    <BaseTypography v-if="user.bio" :text="user.bio" :variant="ITypographyVariant.body2" class="mt-3 text-truncate-3" />
    <div v-if="visibleInterests.length" class="d-flex flex-wrap ga-1 mt-3">
      <v-chip v-for="interest in visibleInterests" :key="interest.value" :prepend-icon="interest.icon" size="x-small" variant="outlined" color="primary">
        {{ interest.label }}
      </v-chip>
      <v-chip v-if="hiddenInterestsCount" size="x-small" variant="text">+{{ hiddenInterestsCount }}</v-chip>
    </div>
  </v-card>
</template>

<script setup lang="ts">
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { getInterestByValue, type IPhotographyInterest } from '@/constants/photographyInterests'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import RouteName from '@/router/RouteName'
import type { UserSummary } from '@/services/usersService'
import { useAuthStore } from '@/stores/authStore'
import { computed } from 'vue'

const MAX_VISIBLE_INTERESTS = 3

const props = defineProps<{ user: UserSummary }>()

const authStore = useAuthStore()
const isMe = computed(() => authStore.currentUsername === props.user.username)

const displayName = computed(() => props.user.displayName || props.user.username)
const initial = computed(() => displayName.value.charAt(0).toUpperCase())

const resolvedInterests = computed<IPhotographyInterest[]>(() =>
  props.user.interests.map(getInterestByValue).filter((i): i is IPhotographyInterest => i !== undefined)
)
const visibleInterests = computed(() => resolvedInterests.value.slice(0, MAX_VISIBLE_INTERESTS))
const hiddenInterestsCount = computed(() => resolvedInterests.value.length - visibleInterests.value.length)
</script>

<style scoped>
.explore-card {
  cursor: pointer;
  transition: transform 0.15s ease, box-shadow 0.15s ease;
}

.explore-card:hover {
  transform: translateY(-2px);
}

.explore-card--me {
  border: 2px solid rgb(var(--v-theme-primary));
}

.text-truncate-3 {
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
</style>
