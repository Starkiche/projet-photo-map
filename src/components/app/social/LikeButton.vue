<template>
  <v-btn
    variant="text"
    :ripple="false"
    class="px-2"
    :aria-label="liked ? 'Retirer le like' : 'Liker'"
    :disabled="!isAuthenticated || isLoading"
    @click="onClick"
  >
    <v-icon :icon="liked ? mdiHeart : mdiHeartOutline" :color="liked ? 'red' : undefined" size="20" class="mr-1" />
    <BaseTypography :variant="ITypographyVariant.body2" :text="String(count)" />
  </v-btn>
</template>

<script setup lang="ts">
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { useLikes } from '@/composables/social/useLikes'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import type { LikeTargetType } from '@/services/likesService'
import { useAuthStore } from '@/stores/authStore'
import { mdiHeart, mdiHeartOutline } from '@mdi/js'
import { computed, onMounted, ref, watch } from 'vue'

const props = defineProps<{
  targetType: LikeTargetType
  targetId: number
}>()

const authStore = useAuthStore()
const isAuthenticated = computed(() => authStore.isAuthenticated)

const { isLoading, fetchSummary, toggleLike } = useLikes()
const count = ref(0)
const liked = ref(false)

const load = async () => {
  const summary = await fetchSummary(props.targetType, props.targetId)
  if (summary) {
    count.value = summary.count
    liked.value = summary.liked
  }
}

const onClick = async () => {
  const wasLiked = liked.value
  const result = await toggleLike(props.targetType, props.targetId, wasLiked)
  if (result) {
    count.value = result.count
    liked.value = result.liked
  }
}

onMounted(load)
watch(() => [props.targetType, props.targetId], load)
</script>
