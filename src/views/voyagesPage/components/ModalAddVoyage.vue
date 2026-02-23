<template>
  <v-dialog v-model="isOpen" persistent max-width="900px">
    <v-card class="pa-6">
      <div class="mb-4">
        <BaseTypography :variant="ITypographyVariant.h4" text="Ajouter un voyage" class="font-weight-bold" />
      </div>

      <v-form @submit.prevent="submitForm">
        <v-row>
          <!-- Type -->
          <v-col cols="12">
            <BaseInputSelect v-model="form.type" :items="typeOptions" label="Type" required />
          </v-col>

          <!-- Titre -->
          <v-col cols="12" sm="6">
            <BaseInputTextFields v-model="form.title" label="Titre" placeholder="ex: Voyage en Italie" required />
          </v-col>

          <v-col cols="12" sm="6">
            <BaseInputTextFields v-model="form.folder" label="nom du folder" placeholder="ex: 2025-12-turin" required />
          </v-col>

          <!-- Résuméé -->
          <v-col cols="12">
            <BaseInputTextarea v-model="form.resume" label="Résumé" placeholder="Décrivez votre voyage..." />
          </v-col>

          <!-- Pays -->
          <v-col cols="12" sm="6">
            <BaseInputTextFields v-model="form.country" label="Pays" placeholder="ex: France" />
          </v-col>

          <!-- Lieux -->
          <v-col cols="12" sm="6">
            <BaseInputTextFields
              v-model="locationsInput"
              label="Lieux (séparés par des virgules)"
              placeholder="Paris, Versailles, Fontainebleau"
              @blur="parseLocations"
            />
            <div v-if="form.locations.length" class="mt-2">
              <v-chip
                v-for="(location, index) in form.locations"
                :key="index"
                closable
                @click:close="removeLocation(index)"
                class="mr-2 mb-2"
              >
                {{ location }}
              </v-chip>
            </div>
          </v-col>

          <!-- Date de début -->
          <v-col cols="12" sm="6">
            <BaseInputTextFields v-model="form.startDate" label="Date de début (DD-MM-YYYY)" placeholder="01-01-2025" />
          </v-col>

          <!-- Date de fin -->
          <v-col cols="12" sm="6">
            <BaseInputTextFields v-model="form.endDate" label="Date de fin (DD-MM-YYYY)" placeholder="15-01-2025" />
          </v-col>

          <!-- Participants -->
          <v-col cols="12">
            <BaseInputTextFields
              v-model="participantsInput"
              label="Participants (séparés par des virgules)"
              placeholder="Jean, Marie, Pierre"
              @blur="parseParticipants"
            />
            <div v-if="form.participants.length" class="mt-2">
              <v-chip
                v-for="(participant, index) in form.participants"
                :key="index"
                closable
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
              @click="triggerFileInput"
              style="cursor: pointer; border-color: rgba(0, 0, 0, 0.1)"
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
                <v-icon :icon="mdiClose" size="small" @click="removeFile(index)" style="cursor: pointer" />
              </div>
            </div>
          </v-col>
        </v-row>

        <!-- Actions -->
        <v-row class="mt-6">
          <v-col cols="12" class="d-flex gap-2 justify-end">
            <v-btn variant="outlined" @click="close">Annuler</v-btn>
            <v-btn type="submit" color="primary" :loading="isLoading"> Ajouter le voyage </v-btn>
          </v-col>
        </v-row>
      </v-form>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import bus from '@/bus/EventBus'
import EventBusName from '@/bus/EventBusName'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import BaseInputTextFields from '@/components/ui-kit/form/BaseInputTextFields.vue'
import BaseInputTextarea from '@/components/ui-kit/form/BaseInputTextarea.vue'
import BaseInputSelect from '@/components/ui-kit/form/BaseInputSelect.vue'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { useCreateVoyage } from '@/composables/useCreateVoyage'
import type { IVoyageCreateForm } from '@/views/voyagesPage/interfaces/IVoyageCreateForm'
import { ref, watch } from 'vue'
import { mdiCloudUploadOutline, mdiClose } from '@mdi/js'

interface Props {
  modelValue: boolean
}

interface Emits {
  (e: 'update:modelValue', value: boolean): void
  (e: 'close'): void
}

const props = defineProps<Props>()
const emit = defineEmits<Emits>()
const { createVoyage } = useCreateVoyage()
const isOpen = ref(props.modelValue)
const fileInputRef = ref<HTMLInputElement>()

// Synchroniser le state local avec les props
watch(
  () => props.modelValue,
  (newVal) => {
    isOpen.value = newVal
  }
)

// Émettre les changements
watch(isOpen, (newVal) => {
  emit('update:modelValue', newVal)
  if (!newVal) {
    emit('close')
  }
})

const isLoading = ref(false)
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

const submitForm = async () => {
  try {
    isLoading.value = true

    // Validation basique
    if (!form.value.title || !form.value.type || !form.value.startDate) {
      alert('Veuillez remplir les champs obligatoires: Titre, Type et Date de debut')
      return
    }

    if (form.value.photos.length === 0) {
      alert('Veuillez selectionner au moins une photo')
      return
    }

    if (form.value.locations.length === 0) {
      alert('Veuillez ajouter au moins un lieu')
      return
    }

    // Creer le voyage avec les photos
    await createVoyage(form.value)

    // Reinitialiser le formulaire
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

    // Emettre un evenement pour recharger la liste
    bus.emit(EventBusName.TRIGGER_SEARCH_VOYAGES)

    // Afficher un message de succes
    alert('Voyage cree avec succes!')

    // Fermer le modal
    close()
  } catch (error) {
    console.error('Erreur:', error)
    alert(`Une erreur est survenue: ${error instanceof Error ? error.message : 'Erreur inconnue'}`)
  } finally {
    isLoading.value = false
  }
}

const close = () => {
  isOpen.value = false
}
</script>

<style scoped></style>
