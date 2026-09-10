<template>
  <div class="profile-header">
    <div class="profile-header-avatar-wrapper">
      <v-avatar
        size="112"
        color="primary"
        class="profile-header-avatar"
        :class="{ 'profile-header-avatar--editable': isOwnProfile }"
        @click="isOwnProfile && triggerAvatarInput()"
      >
        <v-progress-circular v-if="isUploadingAvatar" indeterminate color="white" size="32" />
        <template v-else>
          <v-img v-if="avatarUrl" :src="avatarUrl" :alt="displayName" cover />
          <span v-else class="text-h4 font-weight-bold text-white">{{ initial }}</span>
        </template>
        <div v-if="isOwnProfile && !isUploadingAvatar" class="profile-header-avatar-badge">
          <v-icon :icon="mdiCameraOutline" size="14" color="white" />
        </div>
      </v-avatar>
      <v-icon
        v-if="isOwnProfile && avatarUrl && !isUploadingAvatar"
        :icon="mdiClose"
        size="18"
        class="profile-header-avatar-remove"
        aria-label="Retirer la photo de profil"
        @click.stop="onRemoveAvatar"
      />
      <input ref="avatarInputRef" type="file" accept="image/*" class="d-none" @change="onAvatarSelected" />
    </div>

    <div class="profile-header-name-col">
      <div class="profile-header-name-row">
        <div class="profile-header-name-group">
          <BaseTypography :text="displayName" :variant="ITypographyVariant.h4" class="profile-header-name" />
          <ProfileBadges :catalog="props.badgeCatalog" class="profile-header-badges" />
        </div>
        <div class="profile-header-actions">
          <BaseBtnTertiary
            v-if="isOwnProfile"
            size="small"
            :icon="mdiCog"
            aria-label="Paramètres du profil"
            @click="goToSettings"
          />
          <BaseBtnTertiary size="small" :icon="mdiChartBox" aria-label="Statistiques" @click="goToStats" />
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import ModalCropImage from '@/components/app/ModalCropImage.vue'
import ProfileBadges from '@/components/app/ProfileBadges.vue'
import ModalHomeStats from './ModalHomeStats.vue'
import { useProfileMedia } from '@/composables/users/useProfileMedia'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import router from '@/router'
import RouteName from '@/router/RouteName'
import useModalStore from '@/stores/modalStore'
import type { BadgeCatalogEntry } from '@/services/usersService'
import { mdiCameraOutline, mdiChartBox, mdiClose, mdiCog } from '@mdi/js'
import { computed, ref } from 'vue'

// Carré : l'avatar est ensuite masqué en cercle par le CSS (border-radius du v-avatar), un crop
// carré garantit que ce masque ne recadre plus rien d'inattendu après coup.
const AVATAR_ASPECT_RATIO = 1

const props = defineProps<{ username: string; displayName: string; avatarUrl?: string; isOwnProfile: boolean; badgeCatalog: BadgeCatalogEntry[] }>()

const emit = defineEmits<{
  (e: 'avatar-updated', avatarUrl: string | undefined): void
}>()

const initial = computed(() => (props.displayName || '?').charAt(0).toUpperCase())

const { isUploadingAvatar, uploadAvatar, removeAvatar } = useProfileMedia()
const modalStore = useModalStore()

const avatarInputRef = ref<HTMLInputElement>()

const triggerAvatarInput = () => avatarInputRef.value?.click()

const onAvatarSelected = (event: Event) => {
  const file = (event.target as HTMLInputElement).files?.[0]
  ;(event.target as HTMLInputElement).value = ''
  if (!file) return
  modalStore.open({
    component: ModalCropImage,
    componentProps: {
      file,
      aspectRatio: AVATAR_ASPECT_RATIO,
      onCropped: async (blob: Blob) => {
        const result = await uploadAvatar(blob)
        if (result) emit('avatar-updated', result.avatarUrl)
      }
    }
  })
}

const onRemoveAvatar = async () => {
  const result = await removeAvatar()
  if (result) emit('avatar-updated', result.avatarUrl)
}

const goToSettings = () => {
  router.push({ name: RouteName.SETTINGS })
}

const goToStats = () => {
  modalStore.open({ component: ModalHomeStats, componentProps: { username: props.username } })
}

defineExpose({ triggerAvatarInput })
</script>

<style>
.profile-header {
  display: flex;
  align-items: flex-end;
  gap: 20px;
  flex-wrap: wrap;
  padding: 0 20px;
}

.profile-header-avatar-wrapper {
  position: relative;
  /* Moitié de la taille de l'avatar (112px) : le fait chevaucher le bas de la bannière, posée
     juste au-dessus de cette carte (cf. .profile-card dans HomePage.vue, qui doit rester en
     overflow: visible pour ne pas le rogner). */
  margin-top: -56px;
  flex-shrink: 0;
}

.profile-header-avatar {
  border: 4px solid rgb(var(--v-theme-white));
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.25);
}

.profile-header-avatar--editable {
  cursor: pointer;
}

.profile-header-avatar-badge {
  position: absolute;
  inset: 0;
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.45);
  display: flex;
  align-items: center;
  justify-content: center;
  opacity: 0;
  transition: opacity 0.15s ease;
}

.profile-header-avatar--editable:hover .profile-header-avatar-badge {
  opacity: 1;
}

.profile-header-avatar-remove {
  position: absolute;
  top: -4px;
  right: -4px;
  background: rgb(var(--v-theme-primary));
  color: white;
  border-radius: 50%;
  padding: 2px;
  cursor: pointer;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.4);
}

.profile-header-name-col {
  display: flex;
  flex-direction: column;
  gap: 6px;
  flex: 1 1 auto;
  min-width: 0;
  padding-bottom: 8px;
}

.profile-header-name-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.profile-header-name-group {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  min-width: 0;
}

.profile-header-badges {
  justify-content: flex-start;
}

.profile-header-actions {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
}

.profile-header-name {
  font-weight: 700;
  min-width: 0;
  overflow-wrap: break-word;
}

@media (max-width: 600px) {
  .profile-header {
    flex-direction: column;
    align-items: center;
    text-align: center;
    gap: 8px;
  }

  .profile-header-avatar-wrapper {
    margin-top: -48px;
  }

  .profile-header-avatar {
    width: 96px !important;
    height: 96px !important;
  }

  .profile-header-name-col {
    padding-bottom: 0;
    align-items: center;
  }

  .profile-header-name-row {
    flex-direction: column;
    gap: 4px;
  }

  .profile-header-badges {
    justify-content: center;
  }
}
</style>
