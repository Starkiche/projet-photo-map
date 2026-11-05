<template>
  <div class="profile-header">
    <!-- Son propre profil : un appui sur la photo l'assombrit et affiche 2 boutons (modifier,
         supprimer si une photo existe) ; un appui ailleurs ou à nouveau sur la photo les masque.
         Même principe que la couverture (HomeHero.vue). -->
    <div ref="avatarWrapperRef" class="profile-header-avatar-wrapper">
      <v-avatar
        size="112"
        color="primary"
        class="profile-header-avatar"
        :class="{ 'profile-header-avatar--editable': isOwnProfile }"
        @click="isOwnProfile && !isUploadingAvatar && (avatarActionsVisible = !avatarActionsVisible)"
      >
        <v-progress-circular v-if="isUploadingAvatar" indeterminate color="pmWhite" size="32" />
        <template v-else>
          <v-img v-if="avatarUrl" :src="avatarUrl" :alt="displayName" cover />
          <span v-else class="pm-text-lg font-weight-bold" style="color: rgb(var(--v-theme-pmWhite))">{{ initial }}</span>
        </template>
        <transition name="avatar-actions-fade">
          <div v-if="isOwnProfile && avatarActionsVisible && !isUploadingAvatar" class="profile-header-avatar-actions">
            <!-- Nouvelle photo : depuis l'appareil, ou une photo de ses albums. -->
            <v-menu location="bottom">
              <template #activator="{ props: menuProps }">
                <button
                  v-bind="menuProps"
                  type="button"
                  class="profile-header-avatar-action"
                  :aria-label="avatarUrl ? 'Modifier la photo de profil' : 'Ajouter une photo de profil'"
                  @click.stop
                >
                  <v-icon :icon="mdiCameraOutline" size="20" color="pmWhite" />
                </button>
              </template>
            <v-list density="compact">
              <v-list-item :prepend-icon="mobile ? mdiCellphoneArrowDown : mdiLaptop" :title="mobile ? 'Depuis mon appareil' : 'Depuis mon ordinateur'" @click="onEditAvatar" />
              <v-list-item :prepend-icon="mdiImageMultipleOutline" title="Choisir dans mes albums" @click="onPickAvatarFromAlbums" />
            </v-list>
            </v-menu>
            <button
              v-if="avatarUrl"
              type="button"
              class="profile-header-avatar-action profile-header-avatar-action--danger"
              aria-label="Supprimer la photo de profil"
              @click.stop="onDeleteAvatar"
            >
              <v-icon :icon="mdiDeleteOutline" size="20" color="pmWhite" />
            </button>
          </div>
        </transition>
      </v-avatar>
      <input ref="avatarInputRef" type="file" accept="image/*" class="d-none" @change="onAvatarSelected" />
    </div>

    <div class="profile-header-name-col">
      <div class="profile-header-name-row">
        <div class="profile-header-name-group">
          <BaseTypography :text="displayName" :variant="ITypographyVariant.h1" class="profile-header-name" />
          <!-- Badge de l'offre Premium (lib/plans.ts côté serveur). -->
          <RouterLink v-if="isPremium" :to="{ name: RouteName.PREMIUM }" class="profile-header-premium" title="Membre Premium — découvrir l'offre">
            <v-icon :icon="mdiCrown" size="13" />
            Premium
          </RouterLink>
        </div>
        <!-- Plus de bouton Paramètres ici : bouton flottant au-dessus de ScrollToTopButton sur son
             propre profil (ProfileSettingsFab.vue, cf. HomePage.vue). Plus de bouton Statistiques
             non plus : page dédiée dans le menu du profil (useProfileNavItems.ts). -->
      </div>
      <!-- @pseudo, abonnés, abonnements (HomePage.vue). -->
      <slot name="meta" />
    </div>

    <!-- Suivre / Abonné (profil d'un autre), à droite du nom. -->
    <div v-if="$slots.actions" class="profile-header-actions">
      <slot name="actions" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { useDisplay } from 'vuetify'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { useProfileMedia } from '@/composables/users/useProfileMedia'
import { useProfileImageEditor } from '@/composables/users/useProfileImageEditor'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import type { BadgeCatalogEntry, ChallengeAchievement } from '@/services/usersService'
import { mdiCameraOutline, mdiCellphoneArrowDown, mdiLaptop, mdiCrown, mdiDeleteOutline, mdiImageMultipleOutline } from '@mdi/js'
import RouteName from '@/router/RouteName'
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'

// Carré : l'avatar est ensuite masqué en cercle par le CSS (border-radius du v-avatar), un crop
// carré garantit que ce masque ne recadre plus rien d'inattendu après coup.

const props = defineProps<{ username: string; displayName: string; avatarUrl?: string; isOwnProfile: boolean; badgeCatalog: BadgeCatalogEntry[]; challengeAchievements?: ChallengeAchievement[]; isPremium?: boolean }>()

const emit = defineEmits<{
  (e: 'avatar-updated', avatarUrl: string | undefined): void
}>()

const initial = computed(() => (props.displayName || '?').charAt(0).toUpperCase())

const { removeAvatar } = useProfileMedia()
// PC : « Depuis mon ordinateur » ; mobile : « Depuis mon appareil ».
const { mobile } = useDisplay()
const { isUploadingAvatar, cropAndSave, pickFromAlbums } = useProfileImageEditor()

const avatarInputRef = ref<HTMLInputElement>()

const triggerAvatarInput = () => avatarInputRef.value?.click()

// Boutons modifier / supprimer de la photo, affichés après un premier appui sur la photo.
const avatarActionsVisible = ref(false)
const avatarWrapperRef = ref<HTMLElement>()

const onEditAvatar = () => {
  avatarActionsVisible.value = false
  triggerAvatarInput()
}
const onPickAvatarFromAlbums = () => {
  avatarActionsVisible.value = false
  pickFromAlbums('avatar')
}

const onDeleteAvatar = async () => {
  avatarActionsVisible.value = false
  await onRemoveAvatar()
}

// Appui en dehors de la photo : les boutons se masquent.
const onPointerDownOutside = (event: PointerEvent) => {
  // Choix dans le menu « appareil / albums » (affiché à part) : pas un appui en dehors.
  if ((event.target as Element | null)?.closest?.('.v-overlay')) return
  if (!avatarWrapperRef.value?.contains(event.target as Node)) avatarActionsVisible.value = false
}
watch(avatarActionsVisible, (visible) => {
  if (visible) document.addEventListener('pointerdown', onPointerDownOutside)
  else document.removeEventListener('pointerdown', onPointerDownOutside)
})
onBeforeUnmount(() => document.removeEventListener('pointerdown', onPointerDownOutside))

const onAvatarSelected = (event: Event) => {
  const file = (event.target as HTMLInputElement).files?.[0]
  ;(event.target as HTMLInputElement).value = ''
  if (!file) return
  // Recadrage puis enregistrement (la page suit via PROFILE_MEDIA_UPDATED).
  cropAndSave('avatar', file)
}

const onRemoveAvatar = async () => {
  const result = await removeAvatar()
  if (result) emit('avatar-updated', result.avatarUrl)
}

defineExpose({ triggerAvatarInput })
</script>

<style>
.profile-header {
  display: flex;
  align-items: flex-end;
  gap: 20px;
  flex-wrap: wrap;
  padding: 0;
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
  box-shadow: var(--pm-shadow-strong);
}

.profile-header-avatar--editable {
  cursor: pointer;
}

/* Voile sombre sur la photo + 2 boutons ronds "verre" (modifier, supprimer). */
.profile-header-avatar-actions {
  position: absolute;
  inset: 0;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  border-radius: 50%;
  background: rgba(var(--v-theme-pmBlack), var(--pm-alpha-60));
}

.profile-header-avatar-action {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  padding: 0;
  border: 1.5px solid rgba(var(--v-theme-pmWhite), var(--pm-alpha-60));
  border-radius: 50%;
  background: rgba(var(--v-theme-pmWhite), var(--pm-alpha-18));
  appearance: none;
  outline: none;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  transition: transform 0.15s ease;
}

.profile-header-avatar-action:active {
  transform: scale(0.92);
}

.profile-header-avatar-action--danger {
  border-color: rgba(var(--v-theme-error), var(--pm-alpha-75));
  background: rgba(var(--v-theme-error), var(--pm-alpha-35));
}

.avatar-actions-fade-enter-active,
.avatar-actions-fade-leave-active {
  transition: opacity 0.2s ease;
}

.avatar-actions-fade-enter-from,
.avatar-actions-fade-leave-to {
  opacity: 0;
}

.profile-header-name-col {
  display: flex;
  flex-direction: column;
  gap: 4px;
  flex: 1 1 auto;
  min-width: 0;
  padding-bottom: 8px;
  margin-top: 14px;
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

.profile-header-premium {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 10px;
  border-radius: var(--pm-radius-pill);
  background: linear-gradient(135deg, rgb(var(--v-theme-pmGold)), rgb(var(--v-theme-pmGoldLight)));
  color: rgb(var(--v-theme-pmUmber));
  font-size: var(--pm-text-xs);
  font-weight: 800;
  letter-spacing: 0.04em;
  box-shadow: var(--pm-shadow-strong);
  text-decoration: none;
  transition: transform 0.15s;
}

.profile-header-premium:hover {
  transform: translateY(-1px);
}

.profile-header-name {
  font-size: clamp(1.5rem, 2.6vw, 1.9rem) !important;
  font-weight: 800;
  line-height: 1.15 !important;
  min-width: 0;
  overflow-wrap: break-word;
}

.profile-header-actions {
  flex-shrink: 0;
  padding-bottom: 10px;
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
    margin-top: 0;
  }

  .profile-header-actions {
    padding-bottom: 0;
  }

  .profile-header-name-row {
    flex-direction: column;
    gap: 4px;
  }

  /* Badge Premium sous le nom, les deux centrés. */
  .profile-header-name-group {
    flex-direction: column;
    justify-content: center;
    gap: 6px;
  }
}
</style>
