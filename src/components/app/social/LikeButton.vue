<template>
  <!-- Masqué si le propriétaire de l'album a désactivé les likes (album et ses photos). -->
  <div v-if="!settings.likesDisabled" class="d-flex align-center">
    <v-btn
      variant="text"
      :ripple="false"
      icon
      size="small"
      :aria-label="liked ? 'Retirer le like' : 'Liker'"
      :disabled="!isAuthenticated || isLoading"
      @click="onClick"
    >
      <v-icon :icon="liked ? mdiHeart : mdiHeartOutline" :color="liked ? 'red' : undefined" size="20" />
    </v-btn>
    <BaseTypography
      :variant="ITypographyVariant.body2"
      :text="String(count)"
      class="cursor-pointer px-1"
      @click="openLikersModal"
    />
  </div>
</template>

<script setup lang="ts">
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import ModalLikersList from './ModalLikersList.vue'
import { useLikes } from '@/composables/social/useLikes'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import type { LikeTargetType } from '@/services/likesService'
import { useAuthStore } from '@/stores/authStore'
import useModalStore from '@/stores/modalStore'
import { mdiHeart, mdiHeartOutline } from '@mdi/js'
import { useInteractionSettings } from '@/composables/social/useInteractionSettings'
import { computed, onMounted, ref, toRef, watch } from 'vue'

const props = defineProps<{
  targetType: LikeTargetType
  targetId: number
}>()

const { settings } = useInteractionSettings(toRef(props, 'targetType'), toRef(props, 'targetId'))

const authStore = useAuthStore()
const isAuthenticated = computed(() => authStore.isAuthenticated)
const modalStore = useModalStore()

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

const openLikersModal = () => {
  if (!count.value) return
  modalStore.open(
    {
      component: ModalLikersList,
      componentProps: { targetType: props.targetType, targetId: props.targetId }
    },
    { stacked: true }
  )
}

// Double-tap sur la photo d'un post du fil : like (jamais d'unlike). Renvoie vrai si c'est liké.
const likeIfNeeded = async () => {
  if (!isAuthenticated.value || settings.value.likesDisabled || isLoading.value) return false
  if (!liked.value) await onClick()
  return liked.value
}
defineExpose({ likeIfNeeded })

onMounted(load)
watch(() => [props.targetType, props.targetId], load)
</script>
