<template>
  <BaseDialog :fullscreen="false" card-class="rounded-xl">
    <template #dialog-text>
      <div class="delete-photo-content">
        <div class="delete-photo-icon">
          <v-icon :icon="mdiTrashCanOutline" size="24" color="error" />
        </div>
        <BaseTypography
          :text="isVideo ? 'Supprimer cette vidéo ?' : 'Supprimer cette photo ?'"
          :variant="ITypographyVariant.h3"
          class="font-weight-bold text-center mb-2"
        />
        <BaseTypography
          :text="`La ${isVideo ? 'vidéo' : 'photo'} sera retirée de l'album.`"
          :variant="ITypographyVariant.body2"
          class="text-medium-emphasis text-center mb-5"
        />
        <div class="delete-photo-warning">
          <v-icon :icon="mdiAlertOutline" size="16" color="error" class="flex-shrink-0" />
          <BaseTypography
            text="Attention, cette suppression est définitive."
            :variant="ITypographyVariant.caption"
            text-color="error"
            class="font-weight-semiBold"
          />
        </div>
        <ChallengePhotoNotice :photo-db-ids="[photo.dbId]" />
        <div class="d-flex ga-3 w-100 mt-6">
          <PmBtn variant="outline" class="flex-grow-1" text="Annuler" :disabled="isLoading" @click="close()" />
          <PmBtn tone="danger" class="flex-grow-1" text="Supprimer" :loading="isLoading" @click="confirm()" />
        </div>
      </div>
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import ChallengePhotoNotice from '@/components/app/ChallengePhotoNotice.vue'
import BaseDialog from '@/components/ui-kit/containment/BaseDialog.vue'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { useDeletePhoto } from '@/composables/photos/useDeletePhoto'
import type { IPhoto } from '@/interfaces/IPhoto'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import useModalStore from '@/stores/modalStore'
import { mdiAlertOutline, mdiTrashCanOutline } from '@mdi/js'
import { computed } from 'vue'

interface IProps {
  photo: IPhoto
  folder: string
  onDeleted?: (photo: IPhoto) => void
}
const props = withDefaults(defineProps<IProps>(), {})

const { close } = useModalStore()
const { deletePhoto, isLoading } = useDeletePhoto()

const isVideo = computed(() => props.photo.type === 'video')

const confirm = async () => {
  try {
    await deletePhoto(props.photo, props.folder)
    close()
    props.onDeleted?.(props.photo)
  } catch {
    // Erreur déjà affichée via toast par le composable — modal laissée ouverte pour réessayer.
  }
}
</script>

<style scoped>
.delete-photo-content {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 32px 28px 28px;
  width: 380px;
  max-width: 100%;
}

.delete-photo-icon {
  width: 64px;
  height: 64px;
  border-radius: 50%;
  background: rgba(var(--v-theme-error), var(--pm-alpha-12));
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 16px;
}

.delete-photo-warning {
  display: flex;
  align-items: center;
  gap: 8px;
  background: rgba(var(--v-theme-error), var(--pm-alpha-8));
  border-radius: var(--pm-radius-sm);
  padding: 10px 14px;
  width: 100%;
}
</style>
