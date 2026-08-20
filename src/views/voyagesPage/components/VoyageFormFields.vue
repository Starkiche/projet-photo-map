<template>
  <v-row>
    <!-- Titre -->
    <v-col cols="12" sm="6">
      <BaseInputTextFields
        v-model="model.title"
        label="Titre"
        placeholder="ex: Été 2025"
        required
        :error-messages="errors.title"
        @update:model-value="errors.title = ''"
      />
    </v-col>
    <!-- Pays -->
    <v-col cols="12" sm="6">
      <BaseInputAutocomplete
        v-model="model.country"
        :items="paysOptions"
        label="Pays"
        required
        :error-messages="errors.country"
        @update:model-value="errors.country = ''"
      />
    </v-col>
    <!-- Résumé -->
    <v-col cols="12">
      <BaseInputTextarea
        v-model="model.resume"
        label="Résumé"
        placeholder="Décrivez votre album..."
        required
        :error-messages="errors.resume"
        @update:model-value="errors.resume = ''"
      />
    </v-col>
    <!-- Visibilité -->
    <v-col cols="12" sm="6">
      <BaseInputSelect v-model="model.visibility" :items="visibilityOptions" label="Visibilité" />
    </v-col>
    <!-- Lieux -->
    <v-col cols="12" sm="6">
      <v-combobox
        v-model="model.locations"
        multiple
        chips
        closable-chips
        hide-no-data
        :error-messages="errors.locations"
        @update:model-value="errors.locations = ''"
      >
        <template #label>
          <span class="text-body-2">Lieux</span>
          <span class="text-red"><strong> *</strong></span>
        </template>
      </v-combobox>
    </v-col>
    <!-- Dates -->
    <v-col cols="12" sm="6">
      <BaseInputDate v-model:selected-dates="selectedDatesRange" :datepicker="{ multiple: 'range', max: new Date() }" label="Dates *" />
      <BaseTypography v-if="errors.dates" :text="errors.dates" :variant="ITypographyVariant.caption" class="text-red" />
    </v-col>
    <!-- Tags -->
    <v-col cols="12">
      <BaseTypography text="Tags" :variant="ITypographyVariant.body2" class="font-weight-semiBold mb-2" />
      <div class="d-flex flex-wrap ga-2">
        <v-chip
          v-for="interest in PHOTOGRAPHY_INTERESTS"
          :key="interest.value"
          :prepend-icon="interest.icon"
          :variant="model.tags.includes(interest.value) ? 'flat' : 'outlined'"
          :color="model.tags.includes(interest.value) ? 'primary' : undefined"
          size="small"
          class="cursor-pointer"
          @click="toggleTag(interest.value)"
        >
          {{ interest.label }}
        </v-chip>
      </div>
    </v-col>
  </v-row>
</template>

<script setup lang="ts">
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import BaseInputAutocomplete from '@/components/ui-kit/form/BaseInputAutocomplete.vue'
import BaseInputSelect from '@/components/ui-kit/form/BaseInputSelect.vue'
import BaseInputTextFields from '@/components/ui-kit/form/BaseInputTextFields.vue'
import BaseInputTextarea from '@/components/ui-kit/form/BaseInputTextarea.vue'
import { PHOTOGRAPHY_INTERESTS } from '@/constants/photographyInterests'
import { dateFormat } from '@/helpers/Date.helper'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { getAllPays } from '@/services/paysService'
import { onMounted, ref, watch } from 'vue'
import type { IVoyageFormValues } from '../interfaces/IVoyageFormValues'

const model = defineModel<IVoyageFormValues>({ required: true })

const visibilityOptions = [
  { title: 'Public', value: 'public' },
  { title: 'Amis', value: 'friends' },
  { title: 'Privé', value: 'private' }
]

const paysOptions = ref<{ label: string; value: string }[]>([])

onMounted(async () => {
  const pays = await getAllPays()
  paysOptions.value = pays.map((p) => ({ label: p.nom, value: p.nom }))
})

// Les dates sont stockées en base au format DD-MM-YYYY (tirets), mais BaseInputDate travaille
// en DD/MM/YYYY (slashes) — ni parseStrDate ni parseStrEnDate de Date.helper ne correspondent
// à ce format tiret spécifique, d'où ce petit parseur local pour pré-remplir le picker en édition.
const parseDashDate = (value: string): Date | undefined => {
  if (!value) return undefined
  const [day, month, year] = value.split('-').map(Number)
  if (!day || !month || !year) return undefined
  return new Date(year, month - 1, day)
}

const initialDates = [parseDashDate(model.value.startDate), parseDashDate(model.value.endDate)].filter(
  (d): d is Date => d instanceof Date
)
const selectedDatesRange = ref<Date[]>(initialDates.length === 2 ? initialDates : [])

watch(selectedDatesRange, (dates) => {
  model.value.startDate = dates[0] ? dateFormat(dates[0]) : ''
  model.value.endDate = dates[1] ? dateFormat(dates[1]) : ''
  errors.value.dates = ''
})

const toggleTag = (value: string) => {
  const index = model.value.tags.indexOf(value)
  if (index === -1) model.value.tags.push(value)
  else model.value.tags.splice(index, 1)
}

const errors = ref({
  title: '',
  country: '',
  resume: '',
  locations: '',
  dates: ''
})

const validate = (): boolean => {
  let valid = true

  if (!model.value.title.trim()) {
    errors.value.title = 'Le titre est requis'
    valid = false
  }
  if (!model.value.country?.trim()) {
    errors.value.country = 'Le pays est requis'
    valid = false
  }
  if (!model.value.resume.trim()) {
    errors.value.resume = 'Le résumé est requis'
    valid = false
  }
  if (!model.value.locations.length) {
    errors.value.locations = 'Au moins un lieu est requis'
    valid = false
  }
  if (!model.value.startDate || !model.value.endDate) {
    errors.value.dates = 'Les dates de début et de fin sont requises'
    valid = false
  }

  return valid
}

defineExpose({ validate })
</script>
