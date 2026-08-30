<template>
  <div
    class="hero-parallax"
    :class="{ 'hero-parallax--empty': !coverUrl }"
    :style="coverUrl ? { backgroundImage: `url('${coverUrl}')` } : {}"
  >
    <div class="hero-overlay">
      <div class="hero-frame">
        <div class="hero-avatar-wrapper">
          <v-avatar
            size="88"
            color="primary"
            class="hero-avatar"
            :class="{ 'hero-avatar--editable': isOwnProfile }"
            @click="isOwnProfile && triggerAvatarInput()"
          >
            <v-progress-circular v-if="isUploadingAvatar" indeterminate color="white" size="32" />
            <template v-else>
              <v-img v-if="avatarUrl" :src="avatarUrl" :alt="displayName" cover />
              <span v-else class="text-h4 font-weight-bold text-white">{{ initial }}</span>
            </template>
            <div v-if="isOwnProfile && !isUploadingAvatar" class="hero-avatar-badge">
              <v-icon :icon="mdiCameraOutline" size="14" color="white" />
            </div>
          </v-avatar>
          <v-icon
            v-if="isOwnProfile && avatarUrl && !isUploadingAvatar"
            :icon="mdiClose"
            size="18"
            class="hero-avatar-remove"
            aria-label="Retirer la photo de profil"
            @click.stop="onRemoveAvatar"
          />
        </div>
        <input ref="avatarInputRef" type="file" accept="image/*" class="d-none" @change="onAvatarSelected" />

        <BaseTypography :text="displayName" :variant="ITypographyVariant.h1" class="hero-title" />
        <div v-if="isOwnProfile" class="d-flex align-center ga-2 mt-2">
          <BaseBtnTertiary
            class="hero-edit-profile-btn"
            size="small"
            :icon="mdiCog"
            aria-label="Paramètres du profil"
            @click="goToSettings"
          />
        </div>
      </div>
    </div>

    <template v-if="isOwnProfile">
      <BaseBtnPrimary
        class="hero-cover-btn"
        variant="elevated"
        size="small"
        :prepend-icon="mdiCameraOutline"
        text="Modifier la couverture"
        :loading="isUploadingCover"
        @click="triggerCoverInput()"
      />
      <!-- Masqué sur mobile : `.hero-overlay` (position absolute, sans clip) déborde largement au-delà
           de `.hero-parallax` sur un écran étroit, l'avatar + le nom prenant déjà presque toute la
           hauteur de la bannière (aspect-ratio 3/1) à eux seuls. Un bouton positionné en absolu
           ici — qu'il vise l'espace "libre" en haut ou plus bas — finit toujours par chevaucher soit
           le nom, soit la barre de stats qui suit juste après dans la page (les deux repérés en
           mesurant les positions réelles rendues, pas en le devinant). L'équivalent mobile est rendu
           par HomePage.vue en flux normal, entre HomeHero et HomeFollowBar, où il ne peut chevaucher
           personne. -->
      <BaseBtnPrimary
        v-if="coverUrl && !mobile"
        class="hero-cover-remove-btn"
        variant="text"
        size="small"
        text="Retirer la couverture"
        :loading="isUploadingCover"
        @click="onRemoveCover"
      />
    </template>
    <input ref="coverInputRef" type="file" accept="image/*" class="d-none" @change="onCoverSelected" />
  </div>
</template>

<script setup lang="ts">
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import ModalCropImage from '@/components/app/ModalCropImage.vue'
import { useProfileMedia } from '@/composables/users/useProfileMedia'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import router from '@/router'
import RouteName from '@/router/RouteName'
import useModalStore from '@/stores/modalStore'
import { mdiCameraOutline, mdiClose, mdiCog } from '@mdi/js'
import { computed, ref } from 'vue'
import { useDisplay } from 'vuetify'

// Même ratio que le redimensionnement serveur existant pour la couverture (1920x640, aligné sur
// celui déjà utilisé pour les couvertures d'albums) : le cadre du cropper correspond ainsi à la
// forme réellement conservée après upload.
const COVER_ASPECT_RATIO = 1920 / 640
// Carré : l'avatar est ensuite masqué en cercle par le CSS (border-radius du v-avatar), un crop
// carré garantit que ce masque ne recadre plus rien d'inattendu après coup.
const AVATAR_ASPECT_RATIO = 1

const props = defineProps<{ displayName: string; avatarUrl?: string; coverUrl?: string; isOwnProfile: boolean }>()

const emit = defineEmits<{
  (e: 'avatar-updated', avatarUrl: string | undefined): void
  (e: 'cover-updated', coverUrl: string | undefined): void
}>()

const initial = computed(() => (props.displayName || '?').charAt(0).toUpperCase())

const { isUploadingAvatar, isUploadingCover, uploadAvatar, removeAvatar, uploadCover, removeCover } = useProfileMedia()
const modalStore = useModalStore()
const { mobile } = useDisplay()

const avatarInputRef = ref<HTMLInputElement>()
const coverInputRef = ref<HTMLInputElement>()

const triggerAvatarInput = () => avatarInputRef.value?.click()
const triggerCoverInput = () => coverInputRef.value?.click()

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

const onCoverSelected = (event: Event) => {
  const file = (event.target as HTMLInputElement).files?.[0]
  ;(event.target as HTMLInputElement).value = ''
  if (!file) return
  modalStore.open({
    component: ModalCropImage,
    componentProps: {
      file,
      aspectRatio: COVER_ASPECT_RATIO,
      onCropped: async (blob: Blob) => {
        const result = await uploadCover(blob)
        if (result) emit('cover-updated', result.coverUrl)
      }
    }
  })
}

const onRemoveCover = async () => {
  const result = await removeCover()
  if (result) emit('cover-updated', result.coverUrl)
}

const goToSettings = () => {
  router.push({ name: RouteName.SETTINGS })
}

defineExpose({ triggerAvatarInput, triggerCoverInput })
</script>

<style>
.hero-parallax {
  width: 100%;
  /* Le ratio doit être fixe et identique à celui du cropper (COVER_ASPECT_RATIO, 1920/640) :
     avec une hauteur en `vh`, le ratio réel de la boîte varie selon l'écran et `background-size:
     cover` recadre à nouveau l'image pour la faire correspondre — au-delà du cadre choisi à
     l'upload. Une hauteur dérivée de la largeur garantit que le cadre affiché == le cadre recadré,
     quel que soit l'écran (contrepartie : la bannière n'a plus une hauteur pilotée par le viewport).
     Pas de `background-attachment: fixed` non plus : ça recalculerait `cover` par rapport au
     viewport et ferait défiler l'image au scroll. */
  aspect-ratio: 3 / 1;
  background-size: cover;
  background-position: center;
  position: relative;
}

.hero-parallax--empty {
  background-color: #9e9e9e;
}

.hero-overlay {
  position: absolute;
  inset: 0;
  background: rgba(0, 0, 0, 0.35);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
}

.hero-frame {
  border: 6px solid white;
  padding: 64px 88px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  width: fit-content;
}

.hero-avatar-wrapper {
  position: relative;
  margin-bottom: 8px;
}

.hero-avatar {
  border: 3px solid white;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.4);
}

.hero-avatar--editable {
  cursor: pointer;
}

.hero-avatar-badge {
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

.hero-avatar--editable:hover .hero-avatar-badge {
  opacity: 1;
}

.hero-avatar-remove {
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

.hero-title {
  color: #fff !important;
  font-weight: 700;
  text-shadow: 0 2px 8px rgba(0, 0, 0, 0.5);
}

.hero-subtitle {
  color: rgba(255, 255, 255, 0.85) !important;
  text-shadow: 0 1px 4px rgba(0, 0, 0, 0.4);
  font-style: italic;
}

/* Fond semi-opaque (même esprit que .hero-avatar-badge/.hero-avatar-remove ci-dessus) : garantit
   le contraste de l'icône blanche quel que soit l'arrière-plan. Nécessaire sur mobile, où
   `.hero-frame` déborde largement de la bannière (cf. commentaire plus bas sur .hero-cover-remove-btn)
   — ce bouton se retrouve alors sur le fond blanc de la page plutôt que sur la photo de couverture,
   une icône blanche sans fond y devenait invisible (repéré visuellement, pas dans le code). */
.hero-edit-profile-btn {
  color: white !important;
  border-color: white !important;
  background: rgba(0, 0, 0, 0.45) !important;
}

.hero-cover-btn {
  position: absolute;
  top: 16px;
  right: 16px;
}

.hero-cover-remove-btn {
  position: absolute;
  top: 16px;
  right: 190px;
  color: white !important;
}
</style>
