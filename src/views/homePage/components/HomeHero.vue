<template>
  <div
    class="hero-parallax"
    :class="{ 'hero-parallax--empty': !coverUrl }"
    :style="coverUrl ? { backgroundImage: `url('${coverUrl}')` } : {}"
  >
    <!-- Icônes seules (pas de texte), en haut à droite sur la photo — demande explicite, PC et
         mobile identiques désormais. -->
    <div v-if="isOwnProfile" class="hero-cover-actions">
      <BaseBtnPrimary
        variant="text"
        size="small"
        :icon="mdiCameraOutline"
        :loading="isUploadingCover"
        aria-label="Modifier la couverture"
        @click="triggerCoverInput()"
      />
      <BaseBtnPrimary
        v-if="coverUrl"
        variant="text"
        size="small"
        :icon="mdiDeleteOutline"
        :loading="isUploadingCover"
        aria-label="Retirer la couverture"
        @click="onRemoveCover"
      />
    </div>
    <input ref="coverInputRef" type="file" accept="image/*" class="d-none" @change="onCoverSelected" />
  </div>
</template>

<script setup lang="ts">
import ModalCropImage from '@/components/app/ModalCropImage.vue'
import { useProfileMedia } from '@/composables/users/useProfileMedia'
import useModalStore from '@/stores/modalStore'
import { mdiCameraOutline, mdiDeleteOutline } from '@mdi/js'
import { ref } from 'vue'

// Même ratio que le redimensionnement serveur existant pour la couverture (1920x640, aligné sur
// celui déjà utilisé pour les couvertures d'albums) : le cadre du cropper correspond ainsi à la
// forme réellement conservée après upload.
const COVER_ASPECT_RATIO = 1920 / 640

defineProps<{ coverUrl?: string; isOwnProfile: boolean }>()

const emit = defineEmits<{
  (e: 'cover-updated', coverUrl: string | undefined): void
}>()

const { isUploadingCover, uploadCover, removeCover } = useProfileMedia()
const modalStore = useModalStore()

const coverInputRef = ref<HTMLInputElement>()

const triggerCoverInput = () => coverInputRef.value?.click()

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

defineExpose({ triggerCoverInput })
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
  background-repeat: no-repeat;
  position: relative;
  /* Dégradé bas subtil (au lieu de l'ancien voile uniforme) : juste assez de contraste pour que
     les boutons de couverture restent lisibles, sans assombrir toute la photo — le bas de la
     bannière est de toute façon recouvert par la carte profil qui chevauche l'avatar. */
  isolation: isolate;
}

.hero-parallax::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(to bottom, transparent 55%, rgba(0, 0, 0, 0.45) 100%);
  pointer-events: none;
}

.hero-parallax--empty {
  background-color: #9e9e9e;
}

@media (max-width: 600px) {
  .hero-parallax {
    aspect-ratio: 16 / 10;
  }
}

/* Fond semi-opaque : garantit le contraste de l'icône blanche quelle que soit la couleur de la
   photo sous ces icônes. */
.hero-cover-actions {
  position: absolute;
  top: 16px;
  right: 16px;
  display: flex;
  gap: 8px;
  z-index: 1;
}

.hero-cover-actions .v-btn {
  color: white !important;
  background: rgba(0, 0, 0, 0.45) !important;
}
</style>
