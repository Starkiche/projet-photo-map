<template>
  <BaseDialog :fullscreen="false" card-class="rounded-xl">
    <template #dialog-text>
      <div class="delete-photos-content">
        <div class="delete-photos-icon">
          <v-icon :icon="mdiTrashCanOutline" size="24" color="error" />
        </div>
        <BaseTypography
          :text="count > 1 ? `Supprimer ces ${count} photos ?` : 'Supprimer cette photo ?'"
          :variant="ITypographyVariant.h3"
          class="font-weight-bold text-center mb-2"
        />
        <BaseTypography
          :text="count > 1 ? 'Elles seront retirées de l\'album.' : 'La photo sera retirée de l\'album.'"
          :variant="ITypographyVariant.body2"
          class="text-medium-emphasis text-center mb-5"
        />
        <div class="delete-photos-warning">
          <v-icon :icon="mdiAlertOutline" size="16" color="error" class="flex-shrink-0" />
          <BaseTypography
            text="Attention, cette suppression est définitive."
            :variant="ITypographyVariant.caption"
            text-color="error"
            class="font-weight-semiBold"
          />
        </div>
        <ChallengePhotoNotice :photo-db-ids="photos.map((p) => p.dbId)" />
        <!-- En cours : progression ; « Arrêter » interrompt après la photo en cours. -->
        <div v-if="isDeleting" class="w-100 mt-5">
          <v-progress-linear :model-value="(done / count) * 100" color="error" rounded height="6" />
          <p class="delete-photos-progress">
            {{ stopRequested ? 'Arrêt après la photo en cours…' : `${done} / ${count} photos supprimées` }}
          </p>
        </div>
        <div class="d-flex ga-3 w-100 mt-6">
          <PmBtn variant="outline" v-if="isDeleting" class="flex-grow-1" text="Arrêter" :disabled="stopRequested" @click="stopRequested = true" />
          <PmBtn variant="outline" v-else class="flex-grow-1" text="Annuler" @click="close()" />
          <PmBtn tone="danger" class="flex-grow-1" :text="isDeleting ? `Suppression ${done}/${count}…` : 'Supprimer'" :disabled="isDeleting" @click="confirm()" />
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
import { photoFolderOf } from '@/composables/photos/photoFolder'
import useToast from '@/composables/utils/useToast'
import type { IPhoto } from '@/interfaces/IPhoto'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { deletePhotoEndpoint } from '@/services/photosService'
import { useAlbumUploadStore } from '@/stores/albumUploadStore'
import useModalStore from '@/stores/modalStore'
import { mdiAlertOutline, mdiTrashCanOutline } from '@mdi/js'
import { onBeforeUnmount, ref } from 'vue'

// Suppression de plusieurs photos d'un album (mode sélection de la grille mobile,
// VoyageConsultPage.vue). Une requête par photo (même route que la suppression unitaire), l'une
// après l'autre, avec la progression sur le bouton. `onDeleted` reçoit les photos réellement
// supprimées (en cas d'échec partiel, les autres restent dans l'album). Sans `folder` (« Toutes mes
// photos », photos de plusieurs albums) : l'album de chaque photo.
// Modal refermé pendant la suppression (clic à côté, Échap) : elle continue, avec sa progression et
// « Arrêter » dans la barre du bas (AlbumUploadSnackbar.vue, comme l'ajout de photos).
const props = defineProps<{ photos: IPhoto[]; folder?: string; onDeleted: (deleted: IPhoto[]) => void }>()

const { close } = useModalStore()
const toast = useToast()
const progressStore = useAlbumUploadStore()

const count = props.photos.length
const done = ref(0)
const isDeleting = ref(false)
// « Arrêter » pendant la suppression : les photos déjà supprimées le restent, les autres sont gardées.
const stopRequested = ref(false)
// Suivi dans la barre du bas (masqué tant que le modal est ouvert) ; modal encore affiché ?
let progressKey: number | null = null
let isOpen = true

onBeforeUnmount(() => {
  isOpen = false
  if (progressKey !== null && isDeleting.value) progressStore.update(progressKey, { hidden: false })
})

const confirm = async () => {
  isDeleting.value = true
  progressKey = progressStore.start(count > 1 ? `Suppression de ${count} photos` : "Suppression d'une photo", count, {
    kind: 'delete',
    hidden: true,
    cancel: () => (stopRequested.value = true)
  })
  const deleted: IPhoto[] = []
  for (const photo of props.photos) {
    if (stopRequested.value) break
    try {
      const result = await deletePhotoEndpoint(photo.id, props.folder || photoFolderOf(photo))
      if (result?.success === true) deleted.push(photo)
    } catch {
      // Compté comme échec ci-dessous.
    }
    done.value++
    progressStore.update(progressKey, { uploaded: deleted.length, failed: done.value - deleted.length })
  }
  isDeleting.value = false
  const attempted = done.value
  const failed = attempted - deleted.length
  props.onDeleted(deleted)
  // Modal refermé entre-temps : le bilan s'affiche dans la barre du bas (et surtout pas de close(),
  // qui fermerait un autre modal ouvert depuis).
  if (!isOpen) {
    const stopped = stopRequested.value && attempted < count
    progressStore.update(progressKey, { stopping: false, stopped, ...(stopped && { total: attempted }) })
    progressStore.finish(progressKey)
    return
  }
  progressStore.dismiss(progressKey)
  if (stopRequested.value && attempted < count) {
    toast.displaySuccess({
      message: `Suppression arrêtée : ${deleted.length} photo${deleted.length > 1 ? 's supprimées' : ' supprimée'}, ${count - deleted.length} conservée${count - deleted.length > 1 ? 's' : ''}.`,
      hideCloseButton: true
    })
  } else if (failed > 0) {
    toast.displayError({
      message: `${failed} photo${failed > 1 ? "s n'ont" : " n'a"} pas pu être supprimée${failed > 1 ? 's' : ''}.`
    })
  } else {
    toast.displaySuccess({
      message: `${count} photo${count > 1 ? 's supprimées' : ' supprimée'}.`,
      hideCloseButton: true
    })
  }
  close()
}
</script>

<style scoped>
.delete-photos-content {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 32px 28px 28px;
  width: 380px;
  max-width: 100%;
}

.delete-photos-icon {
  width: 64px;
  height: 64px;
  border-radius: 50%;
  background: rgba(var(--v-theme-error), var(--pm-alpha-12));
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 16px;
}

.delete-photos-progress {
  margin: 6px 0 0;
  text-align: center;
  font-size: var(--pm-text-sm);
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

.delete-photos-warning {
  display: flex;
  align-items: center;
  gap: 8px;
  background: rgba(var(--v-theme-error), var(--pm-alpha-8));
  border-radius: var(--pm-radius-sm);
  padding: 10px 14px;
  width: 100%;
}
</style>
