<template>
  <BaseDialog :fullscreen="false" width="440px">
    <template #dialog-title>
      <BaseTypography :variant="ITypographyVariant.h3" :text="mode === 'followers' ? 'Abonnés' : 'Abonnements'" class="font-weight-bold" />
    </template>

    <template #dialog-text>
      <div style="max-height: 60vh; overflow-y: auto">
        <div v-if="isLoading" class="d-flex justify-center py-6">
          <v-progress-circular indeterminate color="primary" size="24" />
        </div>
        <div v-else-if="!users.length" class="py-4 text-center">
          <BaseTypography
            :text="mode === 'followers' ? 'Aucun abonné pour le moment.' : 'Aucun abonnement pour le moment.'"
            :variant="ITypographyVariant.body2"
            class="text-medium-emphasis"
          />
        </div>
        <div v-else class="d-flex flex-column ga-1">
          <div v-for="user in users" :key="user.username" class="d-flex align-center ga-3 py-2 px-1 follow-row">
            <v-avatar size="40" color="primary" class="flex-shrink-0 cursor-pointer" @click="goToProfile(user.username)">
              <v-img v-if="user.avatarUrl" :src="user.avatarUrl" cover />
              <span v-else class="text-body-1 font-weight-bold text-white">{{ initial(user) }}</span>
            </v-avatar>
            <div class="flex-grow-1 cursor-pointer" style="min-width: 0" @click="goToProfile(user.username)">
              <BaseTypography :text="user.displayName || user.username" :variant="ITypographyVariant.body2" class="font-weight-semiBold" />
              <BaseTypography v-if="user.displayName" :text="`@${user.username}`" :variant="ITypographyVariant.caption" class="text-medium-emphasis" />
            </div>
            <BaseBtnPrimary
              v-if="mode === 'following'"
              text="Ne plus suivre"
              size="small"
              variant="outlined"
              :loading="actioningUsername === user.username"
              @click="onUnfollow(user.username)"
            />
            <BaseBtnPrimary
              v-else-if="mode === 'followers' && isOwnProfile"
              text="Retirer"
              size="small"
              variant="outlined"
              color="error"
              :loading="actioningUsername === user.username"
              @click="onRemoveFollower(user.username)"
            />
          </div>
        </div>
      </div>
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
import BaseDialog from '@/components/ui-kit/containment/BaseDialog.vue'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import router from '@/router'
import RouteName from '@/router/RouteName'
import { usersService, type FollowSummary } from '@/services/usersService'
import useModalStore from '@/stores/modalStore'
import useToast from '@/composables/utils/useToast'
import { onMounted, ref } from 'vue'

const props = defineProps<{
  username: string
  mode: 'followers' | 'following'
  isOwnProfile: boolean
  onChanged?: () => void
}>()

const { close } = useModalStore()
const toast = useToast()

const users = ref<FollowSummary[]>([])
const isLoading = ref(true)
const actioningUsername = ref<string | null>(null)

const initial = (user: FollowSummary) => (user.displayName || user.username || '?').charAt(0).toUpperCase()

const load = async () => {
  isLoading.value = true
  try {
    users.value = props.mode === 'followers' ? await usersService.getFollowers(props.username) : await usersService.getFollowing(props.username)
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : String(err)
    toast.displayError({ message: `Erreur lors du chargement : ${errorMessage}` })
  } finally {
    isLoading.value = false
  }
}

const goToProfile = (username: string) => {
  close()
  router.push({ name: RouteName.USER_PROFILE, params: { username } })
}

const onUnfollow = async (username: string) => {
  actioningUsername.value = username
  try {
    await usersService.unfollow(username)
    users.value = users.value.filter((u) => u.username !== username)
    props.onChanged?.()
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : String(err)
    toast.displayError({ message: `Erreur : ${errorMessage}` })
  } finally {
    actioningUsername.value = null
  }
}

const onRemoveFollower = async (followerUsername: string) => {
  actioningUsername.value = followerUsername
  try {
    await usersService.removeFollower(props.username, followerUsername)
    users.value = users.value.filter((u) => u.username !== followerUsername)
    props.onChanged?.()
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : String(err)
    toast.displayError({ message: `Erreur : ${errorMessage}` })
  } finally {
    actioningUsername.value = null
  }
}

onMounted(load)
</script>

<style scoped>
.follow-row:hover {
  background: rgba(var(--v-theme-primary), 0.05);
  border-radius: 8px;
}
</style>
