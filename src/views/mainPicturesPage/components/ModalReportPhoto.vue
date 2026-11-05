<template>
  <!-- Signaler une photo (visualiseur, action « Signaler ») : motif obligatoire, précision facultative.
       Le signalement remonte au board admin › Gestion (routes/photoReports.ts). -->
  <BaseDialog :fullscreen="false" card-class="rounded-xl">
    <template #dialog-text>
      <div class="d-flex flex-column align-center pa-7" style="width: 420px; max-width: 100%">
        <v-avatar size="64" color="error" variant="tonal" class="mb-4">
          <v-icon :icon="mdiFlagOutline" size="24" />
        </v-avatar>
        <BaseTypography
          :text="isVideo ? 'Signaler cette vidéo' : 'Signaler cette photo'"
          :variant="ITypographyVariant.h3"
          class="font-weight-bold text-center mb-2"
        />
        <BaseTypography
          text="Votre signalement est anonyme pour son auteur : seuls les administrateurs le verront."
          :variant="ITypographyVariant.body2"
          class="text-medium-emphasis text-center mb-5"
        />

        <BaseTypography text="Motif" :variant="ITypographyVariant.body2" class="font-weight-bold w-100 mb-2" />
        <v-chip-group v-model="reason" column mandatory selected-class="text-error" class="w-100 mb-4">
          <v-chip v-for="option in reasonOptions" :key="option.value" :value="option.value" :text="option.label" filter variant="outlined" />
        </v-chip-group>

        <BaseInputTextarea v-model="comment" label="Précisions (facultatif)" :max-length="500" :max-lines="8" class="w-100" />

        <div class="d-flex ga-3 w-100 mt-4">
          <PmBtn variant="outline" class="flex-grow-1" text="Annuler" :disabled="isLoading" @click="close()" />
          <PmBtn tone="danger" class="flex-grow-1" text="Signaler" :loading="isLoading" @click="submit" />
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
import axios from 'axios'
import type { IPhoto } from '@/interfaces/IPhoto'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { PHOTO_REPORT_REASON_LABELS, photoReportsService, type PhotoReportReason } from '@/services/photoReportsService'
import useModalStore from '@/stores/modalStore'
import { mdiFlagOutline } from '@mdi/js'
import { computed, ref } from 'vue'

const props = defineProps<{ photo: IPhoto }>()

const { close } = useModalStore()
const toast = useToast()

const reasonOptions = (Object.keys(PHOTO_REPORT_REASON_LABELS) as PhotoReportReason[]).map((value) => ({
  value,
  label: PHOTO_REPORT_REASON_LABELS[value]
}))
const reason = ref<PhotoReportReason>('inappropriate')
const comment = ref<string | null>('')
const isLoading = ref(false)

const isVideo = computed(() => props.photo.type === 'video')

const submit = async () => {
  if (!props.photo.dbId) {
    return
  }
  isLoading.value = true
  try {
    await photoReportsService.reportPhoto(props.photo.dbId, reason.value, comment.value || undefined)
    close()
    toast.displaySuccess({ message: 'Merci, votre signalement a été transmis aux administrateurs.', hideCloseButton: true })
  } catch (error) {
    const status = axios.isAxiosError(error) ? error.response?.status : undefined
    const message =
      status === 400 && axios.isAxiosError(error) && error.response?.data?.error === 'Cannot report your own photo'
        ? 'Vous ne pouvez pas signaler votre propre photo.'
        : status === 404
          ? 'Cette photo n’existe plus ou n’est plus visible.'
          : 'Signalement impossible, réessayez plus tard.'
    toast.displayError({ message })
  } finally {
    isLoading.value = false
  }
}
</script>
