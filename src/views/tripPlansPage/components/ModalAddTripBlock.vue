<template>
  <BaseDialog :fullscreen="false" card-class="rounded-xl" card-style="width: 480px; max-width: 95vw;">
    <!-- Nouvelle étape (ville / lieu) d'un voyage : nom (suggestions de villes pour la placer sur la
         carte, ou texte libre) et dates, comprises entre le départ et le retour du voyage. -->
    <template #dialog-text>
      <div class="stage-form">
        <div class="d-flex align-center justify-space-between mb-4">
          <BaseTypography :variant="ITypographyVariant.h3" text="Ajouter une étape" class="font-weight-bold" />
          <PmIconBtn :icon="mdiClose" label="Fermer" @click="close()" />
        </div>

        <BaseInputTextFields
          v-model="name"
          label="Ville ou lieu"
          placeholder="Ex : Florence"
          :prepend-inner-icon="mdiMapMarkerOutline"
          autofocus
          class="mb-2"
        />
        <!-- Suggestions : choisir une ville la place aussi sur la carte du voyage. -->
        <div v-if="isSearching" class="d-flex justify-center py-2">
          <v-progress-circular indeterminate color="primary" size="20" />
        </div>
        <div v-else-if="suggestions.length" class="stage-form__suggestions">
          <button v-for="result in suggestions" :key="`${result.latitude}-${result.longitude}`" type="button" class="stage-form__suggestion" @click="pick(result)">
            <v-icon :icon="mdiMapMarker" size="16" />
            <span class="stage-form__suggestion-text">
              <span class="stage-form__suggestion-title">{{ result.title }}</span>
              <span class="stage-form__suggestion-place">{{ result.locationName }}</span>
            </span>
          </button>
        </div>
        <p v-if="picked" class="stage-form__picked">
          <v-icon :icon="mdiCheckCircle" size="14" />
          Placée sur la carte : {{ picked.locationName }}
        </p>

        <BaseInputDate
          v-model:selected-dates="dates"
          :datepicker="{ multiple: 'range', min: bounds.min, max: bounds.max, initial: initialMonth }"
          label="Dates de l'étape"
          class="mt-4"
        />
        <p class="stage-form__hint">{{ datesHint }}</p>

        <BaseTypography v-if="error" :text="error" :variant="ITypographyVariant.caption" text-color="error" class="mt-1" />

        <div class="d-flex justify-end ga-3 mt-5">
          <PmBtn variant="outline" text="Annuler" @click="close()" />
          <PmBtn text="Ajouter l'étape" :loading="isSaving" @click="confirm()" />
        </div>
      </div>
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import BaseDialog from '@/components/ui-kit/containment/BaseDialog.vue'
import BaseInputDate from '@/components/ui-kit/customs/base-input-date/BaseInputDate.vue'
import BaseInputTextFields from '@/components/ui-kit/form/BaseInputTextFields.vue'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { useSearchPlaces } from '@/composables/adresses/useSearchPlaces'
import { dateFormat } from '@/helpers/Date.helper'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import type { GeocodeResult } from '@/services/geocodeService'
import useModalStore from '@/stores/modalStore'
import { formatTripDates, parseDashDate, tripStageDateBounds, tripStageDatesError } from '@/views/tripPlansPage/tripDays'
import { mdiCheckCircle, mdiClose, mdiMapMarker, mdiMapMarkerOutline } from '@mdi/js'
import { computed, ref, watch } from 'vue'

const props = defineProps<{
  planStartDate?: string
  planEndDate?: string
  onAdd: (data: { title: string; startDate?: string; endDate?: string; latitude?: number; longitude?: number }) => Promise<void> | void
}>()

const { close } = useModalStore()
const { search, isLoading: isSearching } = useSearchPlaces()

const name = ref('')
const picked = ref<GeocodeResult | null>(null)
const suggestions = ref<GeocodeResult[]>([])
const dates = ref<Date[]>([])
const isSaving = ref(false)
const error = ref('')

const bounds = computed(() => tripStageDateBounds(props.planStartDate, props.planEndDate))
// Calendrier ouvert sur le mois du départ du voyage.
const initialMonth = computed(() => {
  const start = parseDashDate(props.planStartDate)
  return start ? { month: start.getMonth(), year: start.getFullYear() } : undefined
})
const datesHint = computed(() => {
  if (!props.planStartDate && !props.planEndDate) return 'Facultatif : un jour, ou une période (premier puis dernier jour).'
  return `Entre les dates du voyage : ${formatTripDates(props.planStartDate, props.planEndDate)}.`
})

let debounce: ReturnType<typeof setTimeout> | undefined
watch(name, (value) => {
  if (picked.value && value === picked.value.title) return
  picked.value = null
  if (debounce) clearTimeout(debounce)
  const query = value.trim()
  if (query.length < 3) {
    suggestions.value = []
    return
  }
  debounce = setTimeout(async () => {
    suggestions.value = (await search(query)).slice(0, 5)
  }, 400)
})

const pick = (result: GeocodeResult) => {
  picked.value = result
  name.value = result.title
  suggestions.value = []
}

const confirm = async () => {
  const title = name.value.trim()
  if (!title) {
    error.value = 'Indiquez le nom de la ville ou du lieu'
    return
  }
  const [start, end] = dates.value
  const datesError = tripStageDatesError(start, end, props.planStartDate, props.planEndDate)
  if (datesError) {
    error.value = datesError
    return
  }
  error.value = ''
  isSaving.value = true
  try {
    await props.onAdd({
      title,
      // Un seul jour choisi : l'étape commence et finit ce jour-là.
      startDate: start ? dateFormat(start) : undefined,
      endDate: start ? dateFormat(end ?? start) : undefined,
      latitude: picked.value?.latitude,
      longitude: picked.value?.longitude
    })
    close()
  } finally {
    isSaving.value = false
  }
}
</script>

<style scoped>
.stage-form {
  padding: 24px;
}

.stage-form__suggestions {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border-radius: var(--pm-radius-md);
  border: 1px solid rgba(var(--v-border-color), 0.15);
}

.stage-form__suggestion {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 9px 12px;
  border: none;
  background: none;
  color: inherit;
  text-align: left;
  cursor: pointer;
}

.stage-form__suggestion + .stage-form__suggestion {
  border-top: 1px solid rgba(var(--v-border-color), 0.1);
}

.stage-form__suggestion:hover {
  background: rgba(var(--v-theme-primary), var(--pm-alpha-8));
}

.stage-form__suggestion .v-icon {
  color: rgb(var(--v-theme-primaryText));
}

.stage-form__suggestion-text {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.stage-form__suggestion-title {
  font-size: var(--pm-text-md);
  font-weight: 700;
}

.stage-form__suggestion-place {
  font-size: var(--pm-text-xs);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.stage-form__picked {
  display: flex;
  align-items: center;
  gap: 5px;
  margin: 2px 0 0;
  font-size: var(--pm-text-sm);
  color: rgb(var(--v-theme-success));
}

.stage-form__hint {
  margin: 6px 2px 0;
  font-size: var(--pm-text-xs);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
</style>
