<template>
  <BaseDialog :fullscreen="false" :transparent="false">
    <template #dialog-title>
      <BaseTypography :variant="ITypographyVariant.h3" text="Modifier le voyage" class="font-weight-bold" />
    </template>

    <template #dialog-text>
      <div style="max-height: 70vh; overflow-y: auto" class="pa-2">
        <v-form>
          <v-row>
            <v-col cols="12">
              <BaseInputSelect
                v-model="form.type"
                :items="typeOptions"
                label="Type"
                required
                :error-messages="errors.type"
                @update:model-value="errors.type = ''"
              />
            </v-col>
            <v-col cols="12" sm="6">
              <BaseInputTextFields
                v-model="form.title"
                label="Titre"
                placeholder="ex: Voyage en Italie"
                required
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
                :error-messages="errors.folder"
                @update:model-value="errors.folder = ''"
              />
            </v-col>
            <!-- Résumé -->
            <v-col cols="12">
              <BaseInputTextarea v-model="form.resume" label="Résumé" placeholder="Décrivez votre voyage..." />
            </v-col>
            <!-- Pays -->
            <v-col cols="12" sm="6">
              <BaseInputTextFields
                v-model="form.country"
                label="Pays"
                placeholder="ex: France"
                required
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
                :error-messages="errors.locations"
                @update:model-value="errors.locations = ''"
                @blur="parseLocations"
              />
              <div
                v-if="form.locations.length"
                class="mt-2 d-flex flex-column flex-wrap align-start"
                style="width: fit-content; max-width: 100%"
              >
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
              <BaseInputTextFields
                v-model="form.startDate"
                label="Date de début (DD-MM-YYYY)"
                placeholder="01-01-2025"
                required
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
                :error-messages="errors.participants"
                @update:model-value="errors.participants = ''"
                @blur="parseParticipants"
              />
              <div
                v-if="form.participants.length"
                class="mt-2 d-flex flex-column flex-wrap align-start"
                style="width: fit-content; max-width: 100%"
              >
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
          </v-row>
        </v-form>
      </div>
    </template>

    <template #dialog-actions>
      <BaseBtnPrimary class="my-2" variant="outlined" text="Annuler" @click="close()" />
      <BaseBtnPrimary class="ma-2" text="Confirmer" @click="add()" />
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
import BaseDialog from '@/components/ui-kit/containment/BaseDialog.vue'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import BaseInputSelect from '@/components/ui-kit/form/BaseInputSelect.vue'
import BaseInputTextFields from '@/components/ui-kit/form/BaseInputTextFields.vue'
import BaseInputTextarea from '@/components/ui-kit/form/BaseInputTextarea.vue'
import { useModifyVoyage } from '@/composables/voyages/useModifyVoyage'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import useModalStore from '@/stores/modalStore'
import type { IVoyage } from '@/views/voyagesPage/interfaces/IVoyage'
import { ref } from 'vue'

const props = defineProps<{ voyage: IVoyage; onModified?: (voyage: IVoyage) => void }>()

const { modifyVoyage } = useModifyVoyage()
const { close } = useModalStore()

const locationsInput = ref('')
const participantsInput = ref('')

const typeOptions = [
  { title: 'Voyage', value: 'voyage' },
  { title: 'Événement', value: 'evenement' }
]

const form = ref<IVoyage>({
  type: props.voyage.type,
  title: props.voyage.title,
  folder: props.voyage.folder,
  resume: props.voyage.resume,
  country: props.voyage.country,
  startDate: props.voyage.startDate,
  endDate: props.voyage.endDate,
  locations: props.voyage.locations,
  participants: props.voyage.participants,
  picture: props.voyage.picture,
  id: props.voyage.id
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
    const newLocations = locationsInput.value
      .split(',')
      .map((l) => l.trim())
      .filter((l) => l && !form.value.locations.includes(l))
    form.value.locations = [...form.value.locations, ...newLocations]
    locationsInput.value = ''
  }
}

const parseParticipants = () => {
  if (participantsInput.value.trim()) {
    const newParticipants = participantsInput.value
      .split(',')
      .map((p) => p.trim())
      .filter((p) => p && !form.value.participants.includes(p))
    form.value.participants = [...form.value.participants, ...newParticipants]
    participantsInput.value = ''
  }
}

const removeLocation = (index: number) => {
  form.value.locations?.splice(index, 1)
}

const removeParticipant = (index: number) => {
  form.value.participants?.splice(index, 1)
}

const add = async () => {
  parseLocations()
  parseParticipants()
  if (!validate()) {
    return
  }

  const updated = await modifyVoyage(form.value)
  props.onModified?.(updated)
  close()
}
</script>

<style scoped></style>
