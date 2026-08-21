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
      <v-autocomplete
        v-model="model.countries"
        v-model:search="paysSearch"
        :items="paysOptions"
        item-title="label"
        item-value="value"
        multiple
        chips
        closable-chips
        clearable
        :error-messages="errors.countries"
        @update:model-value="onCountriesChange"
      >
        <template #label>
          <span class="text-body-2">Pays</span>
          <span class="text-red"><strong> *</strong></span>
        </template>
        <template #item="{ item, props: itemProps }">
          <v-list-item v-bind="itemProps" :title="item.label">
            <template #prepend>
              <img :src="getFlagUrl(item.code)" width="24" height="18" class="rounded-sm mr-2" alt="" />
            </template>
          </v-list-item>
        </template>
      </v-autocomplete>
    </v-col>
    <!-- Résumé -->
    <v-col cols="12">
      <BaseInputTextarea
        v-model="model.resume"
        label="Résumé"
        placeholder="Décrivez votre album..."
        required
        :max-length="1000"
        :max-lines="6"
        :error-messages="errors.resume"
        @update:model-value="errors.resume = ''"
      />
      <BaseTypography
        text="De quoi parle cet album, avec qui vous étiez (famille, amis, en solo...), et si c'était un voyage, ce que vous avez préféré."
        :variant="ITypographyVariant.caption"
        text-color="grey700"
        class="font-italic mt-1"
        style="font-size: 0.7rem"
      />
    </v-col>
    <!-- Visibilité -->
    <v-col cols="12" sm="6">
      <BaseInputSelect v-model="model.visibility" :items="ALBUM_VISIBILITY_OPTIONS" label="Visibilité" />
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
      <BaseTypography
        text="Quel(s) pays concerne votre album (un road trip peut en traverser plusieurs) ? Et quels lieux précis y sont associés (villes, sites, quartiers...) ?"
        :variant="ITypographyVariant.caption"
        text-color="grey700"
        class="font-italic mt-1"
        style="font-size: 0.7rem"
      />
    </v-col>
    <!-- Dates -->
    <v-col cols="12" sm="6">
      <BaseInputDate
        v-model:selected-dates="selectedDatesRange"
        :datepicker="{ multiple: 'range', max: new Date() }"
        label="Dates *"
      />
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
import BaseInputSelect from '@/components/ui-kit/form/BaseInputSelect.vue'
import BaseInputTextFields from '@/components/ui-kit/form/BaseInputTextFields.vue'
import BaseInputTextarea from '@/components/ui-kit/form/BaseInputTextarea.vue'
import { PHOTOGRAPHY_INTERESTS } from '@/constants/photographyInterests'
import { dateFormat } from '@/helpers/Date.helper'
import { getFlagUrl } from '@/helpers/Flag.helper'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { getAllPays } from '@/services/paysService'
import { onMounted, ref, watch } from 'vue'
import type { IVoyageFormValues } from '../interfaces/IVoyageFormValues'
import { ALBUM_VISIBILITY_OPTIONS } from '../constants/albumVisibilityOptions'

const model = defineModel<IVoyageFormValues>({ required: true })

const paysOptions = ref<{ label: string; value: string; code: string }[]>([])
const paysSearch = ref('')

onMounted(async () => {
  const pays = await getAllPays()
  paysOptions.value = pays.map((p) => ({ label: p.nom, value: p.nom, code: p.code }))
})

const MAX_COUNTRIES = 10

// Vuetify ne vide pas le texte de recherche après une sélection en mode multiple : sans ça,
// le texte tapé pour trouver un premier pays reste et empêche de filtrer sur le pays suivant.
watch(() => model.value.countries, () => { paysSearch.value = '' })

// Géré ici plutôt que dans le watch ci-dessus : un `@update:model-value="errors.countries = ''"`
// sur le champ s'exécutait après le watch et écrasait systématiquement le message "Maximum X pays"
// qu'on venait de poser sur le même changement.
const onCountriesChange = (countries: string[]) => {
  if (countries.length > MAX_COUNTRIES) {
    model.value.countries = countries.slice(0, MAX_COUNTRIES)
    errors.value.countries = `Maximum ${MAX_COUNTRIES} pays par album`
  } else {
    errors.value.countries = ''
  }
}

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
  countries: '',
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
  if (!model.value.countries?.length) {
    errors.value.countries = 'Le pays est requis'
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
