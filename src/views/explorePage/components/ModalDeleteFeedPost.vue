<template>
  <BaseDialog :fullscreen="false" card-class="rounded-xl">
    <template #dialog-text>
      <div class="delete-post-content">
        <div class="delete-post-icon">
          <v-icon :icon="mdiClose" size="28" color="error" />
        </div>
        <BaseTypography
          text="Supprimer ce post du fil ?"
          :variant="ITypographyVariant.h3"
          class="font-weight-bold text-center mb-2"
        />
        <BaseTypography
          text="Il n'apparaîtra plus dans le fil d'actualité, pour personne. Le contenu original n'est ni modifié ni supprimé."
          :variant="ITypographyVariant.body2"
          class="text-medium-emphasis text-center mb-5"
        />
        <div class="d-flex ga-3 w-100 mt-1">
          <PmBtn variant="outline" class="flex-grow-1" text="Annuler" :disabled="isLoading" @click="close()" />
          <PmBtn tone="danger" class="flex-grow-1" text="Supprimer" :loading="isLoading" @click="confirm()" />
        </div>
      </div>
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import BaseDialog from '@/components/ui-kit/containment/BaseDialog.vue'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import useToast from '@/composables/utils/useToast'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import useModalStore from '@/stores/modalStore'
import { mdiClose } from '@mdi/js'
import { ref } from 'vue'

// Ne supprime rien réellement — masque seulement l'apparition de l'album/la photo dans le fil
// (drapeau "hiddenFromFeed", voir ExploreFeedAlbumCard.vue/ExploreFeedPhotoCard.vue). Le wording
// "Supprimer" est volontairement celui de la demande utilisateur, la description clarifie la
// portée réelle juste en dessous.
const props = defineProps<{ onConfirm: () => Promise<void> }>()

const { close } = useModalStore()
const toast = useToast()
const isLoading = ref(false)

const confirm = async () => {
  isLoading.value = true
  try {
    await props.onConfirm()
    close()
  } catch (err) {
    toast.displayError({ message: err instanceof Error ? err.message : String(err) })
  } finally {
    isLoading.value = false
  }
}
</script>

<style scoped>
.delete-post-content {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 32px 28px 28px;
  width: 380px;
  max-width: 100%;
}

.delete-post-icon {
  width: 64px;
  height: 64px;
  border-radius: 50%;
  background: rgba(var(--v-theme-error), var(--pm-alpha-12));
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 16px;
}
</style>
