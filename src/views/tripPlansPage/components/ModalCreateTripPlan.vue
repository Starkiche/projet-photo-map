<template>
  <BaseDialog :fullscreen="false" card-class="rounded-xl" card-style="width: 520px; max-width: 95vw;">
    <template #dialog-text>
      <div class="pa-6">
        <div class="d-flex align-center justify-space-between mb-4">
          <BaseTypography :variant="ITypographyVariant.h3" text="Planifier un voyage" class="font-weight-bold" />
          <v-btn :icon="mdiClose" variant="text" size="small" @click="close()" />
        </div>

        <BaseTypography text="Lieu de départ" :variant="ITypographyVariant.body2" class="font-weight-semiBold mb-2" />
        <BaseInputTextFields
          v-model="searchQuery"
          label="Rechercher une ville"
          placeholder="Ex : Turin"
          :prepend-inner-icon="mdiMagnify"
          autofocus
          class="mb-2"
        />
        <div v-if="isSearching" class="d-flex justify-center py-4">
          <v-progress-circular indeterminate color="primary" size="24" />
        </div>
        <div v-else-if="searchResults.length && !selectedPlace" class="d-flex flex-column ga-2 mb-3">
          <v-card
            v-for="result in searchResults"
            :key="`${result.latitude}-${result.longitude}`"
            variant="outlined"
            class="pa-3 cursor-pointer"
            @click="selectPlace(result)"
          >
            <BaseTypography :text="result.title" :variant="ITypographyVariant.body1" class="font-weight-semiBold" />
            <BaseTypography :text="result.locationName" :variant="ITypographyVariant.caption" class="text-medium-emphasis" />
          </v-card>
        </div>
        <v-chip v-else-if="selectedPlace" closable color="primary" variant="tonal" class="mb-3" @click:close="clearPlace">
          {{ selectedPlace.title }}
        </v-chip>

        <BaseInputDate
          v-model:selected-dates="selectedDatesRange"
          :datepicker="{ multiple: 'range', max: maxDate }"
          label="Dates du voyage"
          class="mb-2"
        />

        <BaseTypography v-if="error" :text="error" :variant="ITypographyVariant.caption" class="text-red" />

        <div class="d-flex justify-end ga-3 mt-4">
          <BaseBtnPrimary variant="outlined" text="Annuler" @click="close()" />
          <BaseBtnPrimary text="Créer le plan" :loading="isCreating" @click="confirm()" />
        </div>
      </div>
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
import BaseDialog from '@/components/ui-kit/containment/BaseDialog.vue'
import BaseInputDate from '@/components/ui-kit/customs/base-input-date/BaseInputDate.vue'
import BaseInputTextFields from '@/components/ui-kit/form/BaseInputTextFields.vue'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { useSearchPlaces } from '@/composables/adresses/useSearchPlaces'
import { useTripPlansList } from '@/composables/tripPlans/useTripPlansList'
import { dateFormat } from '@/helpers/Date.helper'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import router from '@/router'
import RouteName from '@/router/RouteName'
import useModalStore from '@/stores/modalStore'
import type { GeocodeResult } from '@/services/geocodeService'
import { mdiClose, mdiMagnify } from '@mdi/js'
import { ref, watch } from 'vue'

const { close } = useModalStore()
const { create } = useTripPlansList()
const { search, isLoading: isSearching } = useSearchPlaces()

const searchQuery = ref('')
const searchResults = ref<GeocodeResult[]>([])
const selectedPlace = ref<GeocodeResult | null>(null)
const selectedDatesRange = ref<Date[]>([])
const isCreating = ref(false)
const error = ref('')

// Autorise la sélection de dates FUTURES (à l'inverse de VoyageFormFields.vue, qui plafonne à
// aujourd'hui pour un album déjà vécu) — un plan de voyage sert justement à préparer un séjour à
// venir.
const maxDate = new Date(new Date().setFullYear(new Date().getFullYear() + 3))

let debounceTimer: ReturnType<typeof setTimeout> | undefined
watch(searchQuery, (value) => {
  if (debounceTimer) clearTimeout(debounceTimer)
  selectedPlace.value = null
  const trimmed = value.trim()
  if (trimmed.length < 3) {
    searchResults.value = []
    return
  }
  debounceTimer = setTimeout(async () => {
    searchResults.value = await search(trimmed)
  }, 400)
})

const selectPlace = (result: GeocodeResult) => {
  selectedPlace.value = result
  searchResults.value = []
  error.value = ''
}

const clearPlace = () => {
  selectedPlace.value = null
  searchQuery.value = ''
}

const confirm = async () => {
  if (!selectedPlace.value) {
    error.value = 'Choisissez un lieu de départ'
    return
  }
  isCreating.value = true
  try {
    const [start, end] = selectedDatesRange.value
    const result = await create({
      destination: selectedPlace.value.title,
      startDate: start ? dateFormat(start) : undefined,
      endDate: end ? dateFormat(end) : undefined,
      latitude: selectedPlace.value.latitude,
      longitude: selectedPlace.value.longitude
    })
    if (result) {
      close()
      router.push({ name: RouteName.TRIP_PLAN_DETAIL, params: { id: result.id }, query: { tour: '1' } })
    }
  } finally {
    isCreating.value = false
  }
}
</script>
