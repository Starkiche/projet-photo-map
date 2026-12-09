<template>
  <BaseDialog :fullscreen="false" card-class="follow-list-card rounded-xl" card-style="width: 440px; max-width: 92vw;" title-class="follow-list-title">
    <template #dialog-title>
      <BaseTypography
        :variant="ITypographyVariant.h3"
        :text="mode === 'followers' ? 'Abonné(e)s' : 'Abonnements'"
        class="font-weight-bold"
      />
    </template>

    <template #dialog-text>
      <div class="follow-list-scroll" style="max-height: 60vh; overflow-y: auto">
        <div v-if="isLoading" class="d-flex justify-center py-6">
          <v-progress-circular indeterminate color="primary" size="24" />
        </div>
        <div v-else-if="!users.length" class="py-6 text-center">
          <BaseTypography
            :text="mode === 'followers' ? 'Aucun abonné pour le moment.' : 'Aucun abonnement pour le moment.'"
            :variant="ITypographyVariant.body2"
            class="text-medium-emphasis"
          />
        </div>
        <div v-else class="d-flex flex-column ga-1 ga-sm-3 px-2 px-sm-6 pt-2 pb-6">
          <div v-for="user in users" :key="user.username" class="d-flex align-center ga-2 ga-sm-3 follow-row">
            <v-avatar
              :size="mobile ? 40 : 48"
              :color="user.avatarUrl ? undefined : 'grey-darken-2'"
              class="flex-shrink-0 cursor-pointer"
              @click="goToProfile(user.username)"
            >
              <v-img alt="" v-if="user.avatarUrl" :src="user.avatarUrl" cover />
              <v-icon v-else :icon="mdiAccountCircle" size="32" color="white" />
            </v-avatar>
            <button type="button" class="pm-btn-reset flex-grow-1" style="min-width: 0" @click="goToProfile(user.username)">
              <BaseTypography :text="user.displayName || user.username" :variant="mobile ? ITypographyVariant.subtitle2 : ITypographyVariant.body1" class="font-weight-bold text-truncate" />
              <BaseTypography v-if="user.displayName" :text="`@${user.username}`" :variant="ITypographyVariant.caption" class="text-medium-emphasis text-truncate" />
            </button>
            <PmBtn variant="outline" size="sm" v-if="mode === 'following' && isOwnProfile" text="Ne plus suivre" class="follow-list-action flex-shrink-0 text-black rounded-pill" :loading="actioningUsername === user.username" @click="confirmUnfollow(user)" />
            <PmBtn variant="outline" size="sm" v-else-if="mode === 'followers' && isOwnProfile" text="Retirer" class="follow-list-action flex-shrink-0 text-error rounded-pill" :loading="actioningUsername === user.username" @click="confirmRemoveFollower(user)" />
          </div>
        </div>
      </div>
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import ModalConfirmRemoveFollower from '@/components/app/ModalConfirmRemoveFollower.vue'
import ModalConfirmUnfollow from '@/components/app/ModalConfirmUnfollow.vue'
import BaseDialog from '@/components/ui-kit/containment/BaseDialog.vue'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import router from '@/router'
import RouteName from '@/router/RouteName'
import { usersService, type FollowSummary } from '@/services/usersService'
import useModalStore from '@/stores/modalStore'
import useToast from '@/composables/utils/useToast'
import { mdiAccountCircle } from '@mdi/js'
import { onMounted, ref } from 'vue'
import { useDisplay } from 'vuetify'

const props = defineProps<{
  username: string
  mode: 'followers' | 'following'
  isOwnProfile: boolean
  onChanged?: () => void
}>()

const { close, open } = useModalStore()
const toast = useToast()
const { mobile } = useDisplay()

const users = ref<FollowSummary[]>([])
const isLoading = ref(true)
const actioningUsername = ref<string | null>(null)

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

const performUnfollow = async (username: string) => {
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

const confirmUnfollow = (user: FollowSummary) => {
  open(
    {
      component: ModalConfirmUnfollow,
      componentProps: {
        displayName: user.displayName || user.username,
        onConfirmed: () => performUnfollow(user.username)
      }
    },
    { stacked: true }
  )
}

const performRemoveFollower = async (followerUsername: string) => {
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

const confirmRemoveFollower = (user: FollowSummary) => {
  open(
    {
      component: ModalConfirmRemoveFollower,
      componentProps: {
        displayName: user.displayName || user.username,
        onConfirmed: () => performRemoveFollower(user.username)
      }
    },
    { stacked: true }
  )
}

onMounted(load)
</script>

<style scoped>
.follow-row {
  padding: 8px;
  border-radius: var(--pm-radius-lg);
}

.follow-row:hover {
  background: rgba(var(--v-theme-primary), var(--pm-alpha-4));
}

.follow-list-action {
  min-width: unset !important;
  white-space: nowrap;
}

@media (max-width: 559px) {
  .follow-row {
    padding: 6px;
  }
}
</style>

<!-- Non scopé, volontairement : VDialog téléporte son contenu (v-card-title compris) hors de
     l'arbre DOM de ce composant, donc un `:deep()` en <style scoped> ne l'atteint jamais malgré
     les apparences — le `:deep()` ci-dessus n'a en réalité jamais retiré la ligne de séparation
     (même bug de fond que AuthModal.vue/HomeStats.vue, découvert en vérifiant plutôt qu'en
     supposant que ça marchait). Noms de classes déjà suffisamment spécifiques (`follow-list-*`)
     pour rester sans risque de fuite. -->
<style>
.follow-list-title {
  position: relative;
  justify-content: center;
  padding: 24px 24px 16px;
  /* La classe `.border-b` de BaseDialog pose border-block-end-* (propriété logique), pas
     border-bottom — les deux doivent être neutralisées pour retirer réellement la ligne. */
  border-bottom: none !important;
  border-block-end-width: 0 !important;
}

.follow-list-title .v-btn {
  /* `top`/`right` positifs, contrairement à l'ancienne version (-14px) : le cercle flottait alors
     hors des bornes de la carte, qui a `overflow: hidden` (BaseDialog.vue) — il se retrouvait
     rogné, ne laissant plus qu'un éclat à peine visible au lieu du cercle complet. Pas de fond ni
     de border-radius : une simple croix, sans le fond ovale coloré que BaseDialog.vue ne pose déjà
     pas par défaut (`color="black" variant="text"`) — ce bloc ne fait plus que positionner la
     croix dans le coin, sans rien ajouter visuellement dessus.
  */
  position: absolute;
  top: 12px;
  right: 12px;
}
</style>
