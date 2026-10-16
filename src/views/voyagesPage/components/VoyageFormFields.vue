<template>
  <!-- Formulaire en sections (modale "Modifier l'album", ModalEditVoyage.vue) : chaque section est
       une carte douce avec icône + titre. Le slot par défaut accueille des sections en plus, avec
       les mêmes classes (.album-form-section…, style global plus bas). -->
  <div class="album-form">
    <section class="album-form-section">
      <header class="album-form-section__header">
        <span class="album-form-section__icon"><v-icon :icon="mdiTextBoxOutline" size="18" /></span>
        <span class="album-form-section__title">L'essentiel</span>
      </header>
      <BaseInputTextFields
        v-model="model.title"
        label="Titre"
        placeholder="ex: Été 2025"
        required
        :error-messages="errors.title"
        @update:model-value="errors.title = ''"
      />
      <BaseInputTextarea
        v-model="model.resume"
        label="Résumé"
        placeholder="Décrivez votre album..."
        required
        :max-length="1000"
        :max-lines="6"
        :error-messages="errors.resume"
        class="mt-2"
        @update:model-value="errors.resume = ''"
      />
      <p class="album-form-section__hint">
        De quoi parle cet album, avec qui vous étiez (famille, amis, en solo...), et si c'était un voyage, ce que vous
        avez préféré.
      </p>
    </section>

    <section class="album-form-section">
      <header class="album-form-section__header">
        <span class="album-form-section__icon"><v-icon :icon="mdiMapMarkerRadiusOutline" size="18" /></span>
        <span class="album-form-section__title">Où et quand</span>
      </header>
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
      <v-combobox
        v-model="model.locations"
        multiple
        chips
        closable-chips
        hide-no-data
        :delimiters="[',']"
        class="mt-2"
        :error-messages="errors.locations"
        @update:model-value="errors.locations = ''"
      >
        <template #label>
          <span class="text-body-2">Lieux</span>
          <span class="text-red"><strong> *</strong></span>
        </template>
      </v-combobox>
      <p class="album-form-section__hint">Villes, sites, quartiers… : séparez les lieux par une virgule (ou validez avec Entrée).</p>
      <div class="mt-3">
        <BaseInputDate
          v-model:selected-dates="selectedDatesRange"
          :datepicker="{ multiple: 'range', max: new Date() }"
          label="Dates *"
        />
        <BaseTypography v-if="errors.dates" :text="errors.dates" :variant="ITypographyVariant.caption" class="text-red" />
      </div>
    </section>

    <section class="album-form-section">
      <header class="album-form-section__header">
        <span class="album-form-section__icon"><v-icon :icon="mdiTagMultipleOutline" size="18" /></span>
        <span class="album-form-section__title">Thèmes</span>
      </header>
      <!-- Thèmes par ordre alphabétique, les 6 premiers seulement tant qu'on n'a pas déplié. -->
      <div class="d-flex flex-wrap ga-2">
        <v-chip
          v-for="interest in visibleInterests"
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
      <button v-if="sortedInterests.length > COLLAPSED_INTERESTS" type="button" class="album-form-more" @click="showAllInterests = !showAllInterests">
        <v-icon :icon="showAllInterests ? mdiChevronUp : mdiChevronDown" size="18" />
        <template v-if="showAllInterests">Voir moins</template>
        <template v-else>
          Voir plus
          <span v-if="hiddenSelectedCount" class="album-form-more__hint">
            ({{ hiddenSelectedCount }} sélectionné{{ hiddenSelectedCount > 1 ? 's' : '' }})
          </span>
        </template>
      </button>
    </section>

    <section class="album-form-section">
      <header class="album-form-section__header">
        <span class="album-form-section__icon"><v-icon :icon="mdiEyeOutline" size="18" /></span>
        <span class="album-form-section__title">Qui peut voir l'album</span>
      </header>
      <AlbumVisibilityPicker v-model="model.visibility" />
    </section>

    <slot />
  </div>
</template>

<script setup lang="ts">
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import BaseInputTextFields from '@/components/ui-kit/form/BaseInputTextFields.vue'
import BaseInputTextarea from '@/components/ui-kit/form/BaseInputTextarea.vue'
import { PHOTOGRAPHY_INTERESTS } from '@/constants/photographyInterests'
import { dateFormat } from '@/helpers/Date.helper'
import { getFlagUrl } from '@/helpers/Flag.helper'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { getAllPays } from '@/services/paysService'
import {
  mdiChevronDown,
  mdiChevronUp,
  mdiEyeOutline,
  mdiMapMarkerRadiusOutline,
  mdiTagMultipleOutline,
  mdiTextBoxOutline
} from '@mdi/js'
import { computed, onMounted, ref, watch } from 'vue'
import type { IVoyageFormValues } from '../interfaces/IVoyageFormValues'
import AlbumVisibilityPicker from './AlbumVisibilityPicker.vue'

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

// Thèmes : ordre alphabétique (accents compris), repliés sur les 6 premiers. Les thèmes cochés
// cachés par le repli sont signalés sur le bouton "Voir plus".
const COLLAPSED_INTERESTS = 6
const showAllInterests = ref(false)
const sortedInterests = [...PHOTOGRAPHY_INTERESTS].sort((a, b) => a.label.localeCompare(b.label, 'fr'))
const visibleInterests = computed(() => (showAllInterests.value ? sortedInterests : sortedInterests.slice(0, COLLAPSED_INTERESTS)))
const hiddenSelectedCount = computed(
  () => sortedInterests.slice(COLLAPSED_INTERESTS).filter((interest) => model.value.tags.includes(interest.value)).length
)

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

<style>
/* Sections du formulaire d'album — global (pas scoped) pour s'appliquer aussi aux sections passées
   par le slot (ex. "Interactions" de ModalEditVoyage.vue). */
.album-form {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.album-form-section {
  padding: 16px 16px 12px;
  border-radius: 16px;
  background: rgba(var(--v-theme-on-surface), 0.03);
  border: 1px solid rgba(var(--v-border-color), 0.1);
}

.album-form-section__header {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 14px;
}

.album-form-section__icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  border-radius: 50%;
  color: rgb(var(--v-theme-primary));
  background: rgba(var(--v-theme-primary), 0.12);
}

.album-form-section__title {
  font-size: 0.95rem;
  font-weight: 700;
}

.album-form-section__hint {
  margin: 4px 0 0;
  font-size: 0.75rem;
  line-height: 1.4;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.album-form-more {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-top: 10px;
  padding: 4px 10px 4px 6px;
  border: none;
  border-radius: 999px;
  background: none;
  appearance: none;
  font-size: 0.85rem;
  font-weight: 600;
  color: rgb(var(--v-theme-primary));
  cursor: pointer;
}

.album-form-more:hover {
  background: rgba(var(--v-theme-primary), 0.08);
}

.album-form-more__hint {
  font-weight: 500;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}


</style>
