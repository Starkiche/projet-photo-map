<template>
  <BaseDialog :fullscreen="false" card-class="rounded-xl" card-style="width: 380px; max-width: 92vw;">
    <template #dialog-text>
      <div class="pa-6">
        <div class="d-flex align-center justify-space-between mb-4">
          <BaseTypography :variant="ITypographyVariant.h3" text="Likes" class="font-weight-bold" />
          <PmIconBtn :icon="mdiClose" label="Fermer" @click="close()" />
        </div>

        <div style="max-height: 60vh; overflow-y: auto">
          <div v-if="isLoading" class="d-flex justify-center py-6">
            <v-progress-circular indeterminate color="primary" size="24" />
          </div>
          <div v-else-if="!likers.length" class="py-4 text-center">
            <BaseTypography text="Personne n'a encore liké." :variant="ITypographyVariant.body2" class="text-medium-emphasis" />
          </div>
          <div v-else class="d-flex flex-column ga-1">
            <button
              v-for="liker in likers"
              :key="liker.username"
              type="button"
              class="pm-btn-reset d-flex align-center ga-3 py-2 px-1 liker-row w-100"
              @click="goToProfile(liker.username)"
            >
              <v-avatar size="40" color="primary" class="flex-shrink-0">
                <v-img alt="" v-if="liker.avatarUrl" :src="liker.avatarUrl" cover />
                <span v-else class="pm-text-lg font-weight-bold text-white">{{ initial(liker) }}</span>
              </v-avatar>
              <div style="min-width: 0">
                <BaseTypography :text="liker.displayName || liker.username" :variant="ITypographyVariant.body2" class="font-weight-semiBold" />
                <BaseTypography v-if="liker.displayName" :text="`@${liker.username}`" :variant="ITypographyVariant.caption" class="text-medium-emphasis" />
              </div>
            </button>
          </div>
        </div>
      </div>
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import BaseDialog from '@/components/ui-kit/containment/BaseDialog.vue'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import router from '@/router'
import RouteName from '@/router/RouteName'
import { likesService, type Liker, type LikeTargetType } from '@/services/likesService'
import useModalStore from '@/stores/modalStore'
import useToast from '@/composables/utils/useToast'
import { mdiClose } from '@mdi/js'
import { onMounted, ref } from 'vue'

const props = defineProps<{ targetType: LikeTargetType; targetId: number }>()

const { close } = useModalStore()
const toast = useToast()

const likers = ref<Liker[]>([])
const isLoading = ref(true)

const initial = (liker: Liker) => (liker.displayName || liker.username || '?').charAt(0).toUpperCase()

onMounted(async () => {
  try {
    likers.value = await likesService.listLikers(props.targetType, props.targetId)
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : String(err)
    toast.displayError({ message: `Erreur lors du chargement : ${errorMessage}` })
  } finally {
    isLoading.value = false
  }
})

const goToProfile = (username: string) => {
  close()
  router.push({ name: RouteName.USER_PROFILE, params: { username } })
}
</script>

<style scoped>
.liker-row:hover {
  background: rgba(var(--v-theme-primary), var(--pm-alpha-4));
  border-radius: var(--pm-radius-sm);
}
</style>
