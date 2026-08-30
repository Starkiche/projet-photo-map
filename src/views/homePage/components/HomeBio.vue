<template>
  <div v-if="bio">
    <div style="position: relative; z-index: 1">
      <v-row class="justify-center">
        <v-col cols="12" md="8">
          <div class="d-flex flex-column bg-primary pa-8">
            <BaseTypography text="Bio" class="mb-5" text-color="wihte" :variant="ITypographyVariant.h1" />
            <div ref="bioTextRef" class="mx-8 bio-text" :class="{ 'bio-text--visible': isVisible }">
              <BaseTypography text-color="wihte" :text="bio" :variant="ITypographyVariant.body1" />
            </div>
          </div>
        </v-col>
      </v-row>
    </div>
    <!-- Masquée sur mobile à la demande — pas de repli en flux normal ici comme pour les autres
         bannières (HomeHero.vue/VoyagesListPage.vue) : demande explicite de simplement la retirer,
         pas de la déplacer. -->
    <div v-if="!mobile && (bioPhotoUrl || isOwnProfile)" class="bio-photo-wrapper">
      <img v-if="bioPhotoUrl" :src="bioPhotoUrl" alt="" class="full-width-img" />
      <div v-else class="full-width-img full-width-img--empty" />

      <template v-if="isOwnProfile">
        <BaseBtnPrimary
          class="bio-photo-btn"
          variant="elevated"
          size="small"
          :prepend-icon="mdiCameraOutline"
          text="Modifier la photo"
          :loading="isUploadingBioPhoto"
          @click="triggerFileInput"
        />
        <BaseBtnPrimary
          v-if="bioPhotoUrl"
          class="bio-photo-remove-btn"
          variant="text"
          size="small"
          text="Retirer la photo"
          :loading="isUploadingBioPhoto"
          @click="onRemoveBioPhoto"
        />
      </template>
      <input ref="fileInputRef" type="file" accept="image/*" class="d-none" @change="onFileSelected" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { useProfileMedia } from '@/composables/users/useProfileMedia'
import ModalCropImage from '@/components/app/ModalCropImage.vue'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import useModalStore from '@/stores/modalStore'
import { mdiCameraOutline } from '@mdi/js'
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useDisplay } from 'vuetify'

defineProps<{ bio?: string; bioPhotoUrl?: string; isOwnProfile: boolean }>()
const emit = defineEmits<{ 'bio-photo-updated': [bioPhotoUrl: string | undefined] }>()
const { mobile } = useDisplay()

// Même ratio que le cadre d'affichage (bannière pleine largeur, hauteur fixe 480px) pour une
// résolution desktop courante : le cadre du cropper correspond ainsi à ce que l'utilisateur verra.
const BIO_PHOTO_ASPECT_RATIO = 8 / 3

const { isUploadingBioPhoto, uploadBioPhoto, removeBioPhoto } = useProfileMedia()
const modalStore = useModalStore()
const fileInputRef = ref<HTMLInputElement>()

const triggerFileInput = () => fileInputRef.value?.click()

const onFileSelected = (event: Event) => {
  const file = (event.target as HTMLInputElement).files?.[0]
  ;(event.target as HTMLInputElement).value = ''
  if (!file) return
  modalStore.open({
    component: ModalCropImage,
    componentProps: {
      file,
      aspectRatio: BIO_PHOTO_ASPECT_RATIO,
      onCropped: async (blob: Blob) => {
        const result = await uploadBioPhoto(blob)
        if (result) emit('bio-photo-updated', result.bioPhotoUrl)
      }
    }
  })
}

const onRemoveBioPhoto = async () => {
  const result = await removeBioPhoto()
  if (result) emit('bio-photo-updated', result.bioPhotoUrl)
}

const bioTextRef = ref<HTMLElement | null>(null)
const isVisible = ref(false)

let observer: IntersectionObserver | null = null

onMounted(() => {
  observer = new IntersectionObserver(
    ([entry]) => {
      if (entry?.isIntersecting) {
        isVisible.value = true
        observer?.disconnect()
      }
    },
    { threshold: 0.2 }
  )
})

// La bio arrive de façon asynchrone (chargement du profil) : le `v-if="bio"` peut monter
// ce `div` bien après le `onMounted` du composant, donc on observe dès qu'il apparaît
// plutôt qu'une seule fois au montage.
watch(bioTextRef, (el) => {
  if (el) observer?.observe(el)
})

onBeforeUnmount(() => {
  observer?.disconnect()
})
</script>

<style>
.bio-photo-wrapper {
  position: relative;
}

.full-width-img {
  display: block;
  width: calc(100% + 40px);
  margin-left: -20px; /* compense le px-5 du parent */
  height: 480px;
  object-fit: cover;
  margin-top: -80px; /* remonte l'image pour chevaucher le bas du bloc texte */
  position: relative;
  border-top: 8px solid rgb(var(--v-theme-primary));
  border-bottom: 8px solid rgb(var(--v-theme-primary));
  z-index: 0;
}

.full-width-img--empty {
  background-color: #9e9e9e;
}

.bio-photo-btn {
  position: absolute;
  top: 16px;
  right: 16px;
  z-index: 1;
}

.bio-photo-remove-btn {
  position: absolute;
  top: 16px;
  right: 190px;
  color: white !important;
  z-index: 1;
}

@media (max-width: 600px) {
  .bio-photo-remove-btn {
    top: 60px;
    right: 16px;
  }
}

.bio-text {
  opacity: 0;
  transform: translateX(-32px);
  transition:
    opacity 0.6s ease,
    transform 0.6s ease;
}

.bio-text--visible {
  opacity: 1;
  transform: translateX(0);
}
</style>
