<template>
  <BaseDialog :fullscreen="false" :transparent="false">
    <template #dialog-title>
      <BaseTypography :variant="ITypographyVariant.h3" text="Ajouter un voyage" class="font-weight-bold" />
    </template>

    <template #dialog-text>
      <div style="max-height: 70vh; overflow-y: auto" class="pa-2">
        <v-form>
          <v-row>
            <!-- Type -->
            <v-col cols="12">
              <BaseInputSelect
                v-model="form.type"
                :items="typeOptions"
                label="Type"
                required
                :disabled="isLoading"
                :error-messages="errors.type"
                @update:model-value="errors.type = ''"
              />
            </v-col>
            <!-- Titre -->
            <v-col cols="12" sm="6">
              <BaseInputTextFields
                v-model="form.title"
                label="Titre"
                placeholder="ex: Voyage en Italie"
                required
                :disabled="isLoading"
                :error-messages="errors.title"
                @update:model-value="errors.title = ''"
              />
            </v-col>
            <v-col cols="12" sm="6">
              <BaseInputTextFields
                v-model="form.folder"
                label="nom du folder"
                placeholder="ex: 2025-12-turin"
                required
                :disabled="isLoading"
                :error-messages="errors.folder"
                @update:model-value="errors.folder = ''"
              />
            </v-col>
            <!-- Résumé -->
            <v-col cols="12">
              <BaseInputTextarea v-model="form.resume" label="Résumé" placeholder="Décrivez votre voyage..." :disabled="isLoading" />
            </v-col>
            <!-- Pays -->
            <v-col cols="12" sm="6">
              <BaseInputTextFields
                v-model="form.country"
                label="Pays"
                placeholder="ex: France"
                required
                :disabled="isLoading"
                :error-messages="errors.country"
                @update:model-value="errors.country = ''"
              />
            </v-col>
            <!-- Lieux -->
            <v-col cols="12" sm="6">
              <BaseInputTextFields
                v-model="locationsInput"
                label="Lieux (séparés par des virgules)"
                placeholder="Paris, Versailles, Fontainebleau"
                required
                :disabled="isLoading"
                :error-messages="errors.locations"
                @update:model-value="errors.locations = ''"
                @blur="parseLocations"
              />
              <div v-if="form.locations.length" class="mt-2">
                <v-chip
                  v-for="(location, index) in form.locations"
                  :key="index"
                  closable
                  :disabled="isLoading"
                  @click:close="removeLocation(index)"
                  class="mr-2 mb-2"
                >
                  {{ location }}
                </v-chip>
              </div>
            </v-col>
            <!-- Date de début -->
            <v-col cols="12" sm="6">
              <BaseInputTextFields
                v-model="form.startDate"
                label="Date de début (DD-MM-YYYY)"
                placeholder="01-01-2025"
                required
                :disabled="isLoading"
                :error-messages="errors.startDate"
                @update:model-value="errors.startDate = ''"
              />
            </v-col>
            <!-- Date de fin -->
            <v-col cols="12" sm="6">
              <BaseInputTextFields
                v-model="form.endDate"
                label="Date de fin (DD-MM-YYYY)"
                placeholder="15-01-2025"
                required
                :disabled="isLoading"
                :error-messages="errors.endDate"
                @update:model-value="errors.endDate = ''"
              />
            </v-col>
            <!-- Participants -->
            <v-col cols="12">
              <BaseInputTextFields
                v-model="participantsInput"
                label="Participants (séparés par des virgules)"
                placeholder="Jean, Marie, Pierre"
                required
                :disabled="isLoading"
                :error-messages="errors.participants"
                @update:model-value="errors.participants = ''"
                @blur="parseParticipants"
              />
              <div v-if="form.participants.length" class="mt-2">
                <v-chip
                  v-for="(participant, index) in form.participants"
                  :key="index"
                  closable
                  :disabled="isLoading"
                  @click:close="removeParticipant(index)"
                  class="mr-2 mb-2"
                >
                  {{ participant }}
                </v-chip>
              </div>
            </v-col>
            <!-- Photos -->
            <v-col cols="12">
              <div
                class="d-flex align-center justify-center border-2 border-dashed pa-4 rounded"
                @click="!isLoading && triggerFileInput()"
                :style="{ cursor: isLoading ? 'not-allowed' : 'pointer', borderColor: 'rgba(0, 0, 0, 0.1)' }"
              >
                <input
                  ref="fileInputRef"
                  type="file"
                  multiple
                  accept="image/*,video/*"
                  style="display: none"
                  @change="handleFileSelect"
                />
                <div class="text-center">
                  <v-icon :icon="mdiCloudUploadOutline" size="large" class="mb-2" />
                  <BaseTypography text="Cliquez ou glissez les photos ici" :variant="ITypographyVariant.body2" />
                  <BaseTypography
                    :text="`${form.photos.length} fichier(s) selectionne(s)`"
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
                  class="d-flex align-center justify-between mb-2 pa-2 bg-blue50 rounded"
                >
                  <BaseTypography :text="file.name" :variant="ITypographyVariant.caption" />
                  <v-icon :icon="mdiClose" size="small" @click="!isLoading && removeFile(index)" :style="{ cursor: isLoading ? 'not-allowed' : 'pointer' }" />
                </div>
              </div>
            </v-col>
          </v-row>
        </v-form>
      </div>
    </template>

    <template #dialog-actions>
      <BaseBtnPrimary class="my-2" variant="outlined" text="Annuler" :loading="isLoading" @click="close()" />
      <BaseBtnPrimary class="ma-2" text="Ajouter le voyage" :loading="isLoading" @click="add()" />
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
import BaseDialog from '@/components/ui-kit/containment/BaseDialog.vue'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import BaseInputSelect from '@/components/ui-kit/form/BaseInputSelect.vue'
import BaseInputTextFields from '@/components/ui-kit/form/BaseInputTextFields.vue'
import BaseInputTextarea from '@/components/ui-kit/form/BaseInputTextarea.vue'
import { useCreateVoyage } from '@/composables/voyages/useCreateVoyage'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import useModalStore from '@/stores/modalStore'
import type { IVoyageCreateForm } from '@/views/voyagesPage/interfaces/IVoyageCreateForm'
import { mdiClose, mdiCloudUploadOutline } from '@mdi/js'
import { ref } from 'vue'

const { createVoyage, isLoading } = useCreateVoyage()
const { close } = useModalStore()
const fileInputRef = ref<HTMLInputElement>()

const locationsInput = ref('')
const participantsInput = ref('')

const typeOptions = [
  { title: 'Voyage', value: 'voyage' },
  { title: 'Événement', value: 'evenement' }
]

const form = ref<IVoyageCreateForm>({
  type: 'voyage',
  title: '',
  folder: '',
  resume: '',
  country: '',
  startDate: '',
  endDate: '',
  locations: [],
  participants: [],
  photos: []
})

const errors = ref({
  type: '',
  title: '',
  folder: '',
  country: '',
  locations: '',
  startDate: '',
  endDate: '',
  participants: ''
})

const validate = (): boolean => {
  let valid = true

  if (!form.value.type) {
    errors.value.type = 'Le type est requis'
    valid = false
  }
  if (!form.value.title.trim()) {
    errors.value.title = 'Le titre est requis'
    valid = false
  }
  if (!form.value.folder.trim()) {
    errors.value.folder = 'Le nom du dossier est requis'
    valid = false
  }
  if (!form.value.country?.trim()) {
    errors.value.country = 'Le pays est requis'
    valid = false
  }
  if (!form.value.locations.length && !locationsInput.value.trim()) {
    errors.value.locations = 'Au moins un lieu est requis'
    valid = false
  }
  if (!form.value.startDate.trim()) {
    errors.value.startDate = 'La date de début est requise'
    valid = false
  }
  if (!form.value.endDate.trim()) {
    errors.value.endDate = 'La date de fin est requise'
    valid = false
  }
  if (!form.value.participants.length && !participantsInput.value.trim()) {
    errors.value.participants = 'Au moins un participant est requis'
    valid = false
  }

  return valid
}

const parseLocations = () => {
  if (locationsInput.value.trim()) {
    form.value.locations = locationsInput.value
      .split(',')
      .map((l) => l.trim())
      .filter((l) => l)
    locationsInput.value = ''
  }
}

const parseParticipants = () => {
  if (participantsInput.value.trim()) {
    form.value.participants = participantsInput.value
      .split(',')
      .map((p) => p.trim())
      .filter((p) => p)
    participantsInput.value = ''
  }
}

const removeLocation = (index: number) => {
  form.value.locations?.splice(index, 1)
}

const removeParticipant = (index: number) => {
  form.value.participants?.splice(index, 1)
}

const triggerFileInput = () => {
  fileInputRef.value?.click()
}

const handleFileSelect = (event: Event) => {
  const target = event.target as HTMLInputElement
  const files = target.files
  if (files) {
    form.value.photos = Array.from(files)
  }
}

const removeFile = (index: number) => {
  form.value.photos.splice(index, 1)
}

const add = async () => {
  parseLocations()
  parseParticipants()
  if (!validate()) {
    return
  }

  await createVoyage(form.value)

  form.value = {
    type: 'voyage',
    title: '',
    resume: '',
    folder: '',
    country: '',
    startDate: '',
    endDate: '',
    locations: [],
    participants: [],
    photos: []
  }
  locationsInput.value = ''
  participantsInput.value = ''
  errors.value = {
    type: '',
    title: '',
    folder: '',
    country: '',
    locations: '',
    startDate: '',
    endDate: '',
    participants: ''
  }
  close()
}
</script>

<style scoped></style>
