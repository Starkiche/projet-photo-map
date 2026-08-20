<template>
  <v-container class="py-8" style="max-width: 760px">
    <BaseTypography text="Ajouter un album" :variant="ITypographyVariant.h1" class="mb-6 text-center font-weight-bold" />

    <v-form>
      <VoyageFormFields ref="formFieldsRef" v-model="form" />

      <!-- Photos -->
      <div class="mt-2">
        <div
          class="d-flex align-center justify-center border-2 border-dashed pa-4 rounded"
          @click="!isLoading && triggerFileInput()"
          :style="{ cursor: isLoading ? 'not-allowed' : 'pointer', borderColor: 'rgba(0, 0, 0, 0.1)' }"
        >
          <input ref="fileInputRef" type="file" multiple accept="image/*" style="display: none" @change="handleFileSelect" />
          <div class="text-center">
            <v-icon :icon="mdiCloudUploadOutline" size="large" class="mb-2" />
            <BaseTypography text="Cliquez ou glissez les photos ici" :variant="ITypographyVariant.body2" />
            <BaseTypography
              :text="`${form.photos.length} fichier(s) sélectionné(s)`"
              :variant="ITypographyVariant.caption"
              textColor="grey700"
              class="mt-1"
            />
          </div>
        </div>
        <div v-if="form.photos.length" class="mt-3">
          <div
            v-for="(file, index) in form.photos"
            :key="index"
            class="d-flex align-center justify-space-between mb-2 pa-2 bg-blue50 rounded"
          >
            <BaseTypography :text="file.name" :variant="ITypographyVariant.caption" />
            <v-icon :icon="mdiClose" size="small" class="cursor-pointer" @click="!isLoading && removeFile(index)" />
          </div>
        </div>
      </div>

      <div class="d-flex justify-end ga-2 mt-6">
        <BaseBtnPrimary variant="outlined" text="Annuler" :disabled="isLoading" @click="goBack" />
        <BaseBtnPrimary text="Créer l'album" :loading="isLoading" @click="submit" />
      </div>
    </v-form>
  </v-container>
</template>

<script setup lang="ts">
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import VoyageFormFields from '@/views/voyagesPage/components/VoyageFormFields.vue'
import { useCreateVoyage } from '@/composables/voyages/useCreateVoyage'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import router from '@/router'
import RouteName from '@/router/RouteName'
import type { IVoyageCreateForm } from '@/views/voyagesPage/interfaces/IVoyageCreateForm'
import { mdiClose, mdiCloudUploadOutline } from '@mdi/js'
import { ref } from 'vue'

const props = defineProps<{ username: string }>()

const { createVoyage, isLoading } = useCreateVoyage()

const formFieldsRef = ref<InstanceType<typeof VoyageFormFields>>()
const fileInputRef = ref<HTMLInputElement>()

const form = ref<IVoyageCreateForm>({
  title: '',
  resume: '',
  country: '',
  startDate: '',
  endDate: '',
  locations: [],
  photos: [],
  tags: [],
  visibility: 'public'
})

const triggerFileInput = () => fileInputRef.value?.click()

const handleFileSelect = (event: Event) => {
  const files = (event.target as HTMLInputElement).files
  if (files) form.value.photos = Array.from(files)
}

const removeFile = (index: number) => {
  form.value.photos.splice(index, 1)
}

const goBack = () => {
  router.push({ name: RouteName.VOYAGES, params: { username: props.username } })
}

const submit = async () => {
  if (!formFieldsRef.value?.validate()) return
  const result = await createVoyage(form.value)
  await router.push({ name: RouteName.VOYAGE_CONSULT, params: { folder: result.voyage.folder } })
}
</script>
