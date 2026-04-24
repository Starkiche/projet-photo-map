<template>
  <BaseDialog :fullscreen="false" :transparent="false" width="800px">
    <template #dialog-title>
      <BaseTypography :variant="ITypographyVariant.h3" text="Ajouter des photos" class="font-weight-bold" />
    </template>

    <template #dialog-text>
      <div class="pa-2" style="max-height: 70vh; overflow-y: auto" width="100%">
        <v-col cols="12">
          <div
            class="d-flex align-center justify-center border-2 border-dashed pa-4 rounded"
            @click="triggerFileInput"
            style="cursor: pointer; border-color: rgba(0, 0, 0, 0.1)"
          >
            <input
              ref="fileInputRef"
              type="file"
              multiple
              accept="image/*"
              style="display: none"
              @change="handleFileSelect"
            />
            <div class="text-center">
              <v-icon :icon="mdiCloudUploadOutline" size="large" class="mb-2" />
              <BaseTypography text="Cliquez ou glissez les photos ici" :variant="ITypographyVariant.body2" />
              <BaseTypography
                :text="`${photos.length} fichier(s) selectionne(s)`"
                :variant="ITypographyVariant.caption"
                textColor="grey700"
                class="mt-1"
              />
            </div>
          </div>
          <div v-if="photos.length" class="mt-3">
            <div
              v-for="(file, index) in photos"
              :key="index"
              class="d-flex align-center justify-between mb-2 pa-2 bg-blue50 rounded"
            >
              <BaseTypography :text="file.name" :variant="ITypographyVariant.caption" />
              <v-icon :icon="mdiClose" size="small" @click="removeFile(index)" style="cursor: pointer" />
            </div>
          </div>
        </v-col>
      </div>
    </template>

    <template #dialog-actions>
      <BaseBtnPrimary class="my-2" variant="outlined" text="Annuler" @click="close()" :loading="isLoading" />
      <BaseBtnPrimary class="ma-2" text="Ajouter" @click="add()" :loading="isLoading" />
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
import BaseDialog from '@/components/ui-kit/containment/BaseDialog.vue'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { useAddPhotosToVoyage } from '@/composables/voyages/useAddPhotosToVoyage'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import useModalStore from '@/stores/modalStore'
import { mdiClose, mdiCloudUploadOutline } from '@mdi/js'
import { ref } from 'vue'

const props = defineProps<{ voyageId: number; onAdded?: () => void }>()
const { close } = useModalStore()

const photos = ref<File[]>([])

const { addPhotosToVoyage, isLoading } = useAddPhotosToVoyage()
const fileInputRef = ref<HTMLInputElement>()

const triggerFileInput = () => {
  fileInputRef.value?.click()
}

const handleFileSelect = (event: Event) => {
  const target = event.target as HTMLInputElement
  const files = target.files
  if (files) {
    photos.value = Array.from(files)
  }
}

const removeFile = (index: number) => {
  photos.value.splice(index, 1)
}

const add = async () => {
  await addPhotosToVoyage(props.voyageId, photos.value)
  props.onAdded?.()
  close()
}
</script>
