<template>
  <div class="trip-block-card">
    <div class="trip-block-card__header">
      <v-icon v-if="canEdit && !isEditing" :icon="mdiDrag" class="trip-item-drag-handle" size="20" />
      <v-icon :icon="mdiCity" color="primary" size="22" />
      <BaseInputTextFields v-if="isEditing" v-model="draftTitle" density="compact" hide-details class="trip-block-card__title-input" />
      <BaseTypography v-else :text="item.title || 'Sans titre'" :variant="ITypographyVariant.h4" class="font-weight-bold" />
      <v-spacer />
      <template v-if="canEdit && !isEditing">
        <v-btn :icon="mdiPencil" size="x-small" variant="text" @click="onStartEdit" />
        <v-btn :icon="mdiClose" size="x-small" variant="text" @click="emit('remove-item')" />
      </template>
    </div>

    <template v-if="!isEditing">
      <BaseTypography
        v-if="item.startDate || item.endDate"
        :text="`${item.startDate ?? '?'} → ${item.endDate ?? '?'}`"
        :variant="ITypographyVariant.body2"
        class="text-medium-emphasis mb-3"
      />
      <BaseTypography
        v-if="item.noteText"
        :text="item.noteText"
        :variant="ITypographyVariant.body2"
        class="text-medium-emphasis mb-3 trip-block-card__note-readonly"
      />
      <BaseTypography
        v-if="item.amount"
        :text="`Budget : ${item.amount} ${item.currency}`"
        :variant="ITypographyVariant.body2"
        class="text-medium-emphasis mb-3"
      />
    </template>

    <template v-else>
      <div class="mb-3">
        <BaseInputDate v-model:selected-dates="draftDatesRange" :datepicker="{ multiple: 'range', max: maxDate }" label="Dates" />
      </div>

      <BaseInputTextarea
        v-model="draftNoteText"
        label="Note du bloc"
        placeholder="Note pour ce bloc (ex: réservation hôtel...)"
        persistent-placeholder
        :max-length="NOTE_MAX_LENGTH"
        :max-lines="NOTE_MAX_LINES"
        class="mb-3"
      />

      <div class="d-flex align-center ga-2 mb-2 flex-wrap">
        <BaseInputTextFields
          v-model.number="draftAmount"
          type="number"
          min="0"
          label="Budget du bloc"
          density="compact"
          hide-details
          style="max-width: 160px"
        />
        <v-select v-model="draftCurrency" :items="TRIP_CURRENCY_OPTIONS" density="compact" hide-details style="max-width: 90px" />
        <v-select
          v-model="draftPayerIds"
          :items="participants"
          item-title="displayName"
          item-value="id"
          multiple
          density="compact"
          hide-details
          placeholder="Tout le monde paie"
          style="max-width: 220px"
        />
      </div>
      <div class="d-flex ga-2 mb-3">
        <BaseBtnPrimary text="Annuler" variant="outlined" size="small" @click="onCancel" />
        <BaseBtnPrimary text="Valider" size="small" @click="onValidate" />
      </div>
    </template>

    <draggable
      v-if="item.places.length"
      :model-value="item.places"
      item-key="id"
      handle=".trip-place-drag-handle"
      class="d-flex flex-column ga-2 mb-3"
      :animation="200"
      :disabled="!canEdit"
      @update:model-value="onReorderPlaces"
    >
      <template #item="{ element: place }">
        <TripPlaceRow
          :place="place"
          :participants="participants"
          :can-edit="canEdit"
          @update="(data) => emit('update-place', place.id, data)"
          @remove="emit('remove-place', place.id)"
          @focus="(lat, lng) => emit('focus-place', lat, lng)"
        />
      </template>
    </draggable>

    <template v-if="canEdit">
      <BaseInputTextFields
        v-model="placeSearchQuery"
        data-tour="trip-plan-search"
        label="Ajouter un lieu"
        placeholder="Ex : Musée Égyptien"
        :prepend-inner-icon="mdiMagnify"
        density="compact"
        class="mb-2"
      />
      <div v-if="isSearching" class="d-flex justify-center py-2">
        <v-progress-circular indeterminate color="primary" size="20" />
      </div>
      <div v-else-if="placeSearchResults.length" class="d-flex flex-column ga-1 mb-3">
        <v-card
          v-for="result in placeSearchResults"
          :key="`${result.latitude}-${result.longitude}`"
          variant="outlined"
          density="compact"
          class="pa-2 cursor-pointer"
          @click="selectSearchResult(result)"
        >
          <BaseTypography :text="result.title" :variant="ITypographyVariant.body2" class="font-weight-semiBold" />
          <BaseTypography :text="result.locationName" :variant="ITypographyVariant.caption" class="text-medium-emphasis" />
        </v-card>
      </div>

      <div v-if="recommendedPlaces.length" class="mb-2">
        <BaseTypography text="Lieux recommandés" :variant="ITypographyVariant.caption" class="font-weight-semiBold text-medium-emphasis mb-1" />
        <div class="trip-block-card__recommended">
          <div v-for="rec in recommendedPlaces" :key="rec.addressId" class="trip-recommended-card">
            <v-img v-if="rec.photoUrl" :src="rec.photoUrl" height="64" cover class="rounded mb-1" />
            <v-icon
              :icon="getAdresseTypeConfig(rec.typeOfAdress[0] as IAdresseType | undefined).icon"
              size="14"
              :color="getAdresseTypeConfig(rec.typeOfAdress[0] as IAdresseType | undefined).vuetifyColor"
            />
            <BaseTypography :text="rec.title" :variant="ITypographyVariant.caption" class="font-weight-semiBold text-truncate" />
            <v-btn :icon="mdiPlus" size="x-small" color="primary" variant="elevated" class="trip-recommended-card__add" @click="addRecommended(rec)" />
          </div>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import BaseInputDate from '@/components/ui-kit/customs/base-input-date/BaseInputDate.vue'
import BaseInputTextarea from '@/components/ui-kit/form/BaseInputTextarea.vue'
import BaseInputTextFields from '@/components/ui-kit/form/BaseInputTextFields.vue'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import TripPlaceRow from './TripPlaceRow.vue'
import { useSearchPlaces } from '@/composables/adresses/useSearchPlaces'
import { dateFormat } from '@/helpers/Date.helper'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { tripPlansService } from '@/services/tripPlansService'
import type { GeocodeResult } from '@/services/geocodeService'
import { getAdresseTypeConfig } from '@/views/adressesPage/adresseTypeConfig'
import type { IAdresseType } from '@/views/adressesPage/interfaces/IAdresseType'
import { TRIP_CURRENCY_OPTIONS, type ITripItem, type ITripParticipant, type ITripRecommendedPlace } from '@/views/tripPlansPage/interfaces/ITripPlan'
import { mdiCity, mdiClose, mdiDrag, mdiMagnify, mdiPencil, mdiPlus } from '@mdi/js'
import { ref, watch } from 'vue'
import draggable from 'vuedraggable'

const NOTE_MAX_LENGTH = 150
const NOTE_MAX_LINES = 3

const props = defineProps<{ item: ITripItem; planId: number; participants: ITripParticipant[]; canEdit: boolean }>()
const emit = defineEmits<{
  'update-item': [data: Record<string, unknown>]
  'remove-item': []
  'add-place': [data: { addressId?: number; title: string; latitude: number; longitude: number; photoUrl?: string; typeOfAdress?: string[] }]
  'update-place': [placeId: number, data: { noteText?: string; amount?: number | null; currency?: string; payerParticipantIds?: number[] }]
  'remove-place': [placeId: number]
  'reorder-places': [orderedIds: number[]]
  'focus-place': [lat: number, lng: number]
}>()

const maxDate = new Date(new Date().setFullYear(new Date().getFullYear() + 3))

const parseDashDate = (value?: string): Date | undefined => {
  if (!value) return undefined
  const parts = value.includes('/') ? value.split('/') : value.split('-')
  if (parts.length !== 3) return undefined
  const [day, month, year] = parts.map(Number)
  if (!day || !month || !year) return undefined
  return new Date(year, month - 1, day)
}
const datesFromItem = (item: ITripItem): Date[] => {
  const dates = [parseDashDate(item.startDate), parseDashDate(item.endDate)].filter((d): d is Date => d instanceof Date)
  return dates.length === 2 ? dates : []
}

const isEditing = ref(false)
const draftTitle = ref(props.item.title ?? '')
const draftNoteText = ref(props.item.noteText ?? '')
const draftAmount = ref<number | null>(props.item.amount ?? null)
const draftCurrency = ref(props.item.currency)
const draftPayerIds = ref<number[]>(props.item.payerParticipantIds ?? [])
const draftDatesRange = ref<Date[]>(datesFromItem(props.item))

watch(
  () => props.item,
  (item) => {
    if (isEditing.value) return
    draftTitle.value = item.title ?? ''
    draftNoteText.value = item.noteText ?? ''
    draftAmount.value = item.amount ?? null
    draftCurrency.value = item.currency
    draftPayerIds.value = item.payerParticipantIds ?? []
    draftDatesRange.value = datesFromItem(item)
  }
)

const onStartEdit = () => {
  draftTitle.value = props.item.title ?? ''
  draftNoteText.value = props.item.noteText ?? ''
  draftAmount.value = props.item.amount ?? null
  draftCurrency.value = props.item.currency
  draftPayerIds.value = props.item.payerParticipantIds ?? []
  draftDatesRange.value = datesFromItem(props.item)
  isEditing.value = true
}

const onCancel = () => {
  isEditing.value = false
}

const onValidate = () => {
  const [start, end] = draftDatesRange.value
  emit('update-item', {
    title: draftTitle.value.trim() || props.item.title,
    startDate: start ? dateFormat(start) : undefined,
    endDate: end ? dateFormat(end) : undefined,
    noteText: draftNoteText.value,
    amount: draftAmount.value !== null ? Math.max(0, draftAmount.value) : null,
    currency: draftCurrency.value,
    payerParticipantIds: draftPayerIds.value
  })
  isEditing.value = false
}

const onReorderPlaces = (newOrder: ITripItem['places']) => {
  emit(
    'reorder-places',
    newOrder.map((p) => p.id)
  )
}

// ─── Recherche de lieu à ajouter (geocode, comme "Ajouter une adresse") ─────
const { search, isLoading: isSearching } = useSearchPlaces()
const placeSearchQuery = ref('')
const placeSearchResults = ref<GeocodeResult[]>([])
let searchDebounce: ReturnType<typeof setTimeout> | undefined
watch(placeSearchQuery, (value) => {
  if (searchDebounce) clearTimeout(searchDebounce)
  const trimmed = value.trim()
  if (trimmed.length < 3) {
    placeSearchResults.value = []
    return
  }
  searchDebounce = setTimeout(async () => {
    placeSearchResults.value = await search(trimmed)
  }, 400)
})
const selectSearchResult = (result: GeocodeResult) => {
  emit('add-place', { title: result.title, latitude: result.latitude, longitude: result.longitude, typeOfAdress: result.typeOfAdress })
  placeSearchQuery.value = ''
  placeSearchResults.value = []
}

// ─── Lieux recommandés (mes adresses + listes communautaires pour cette ville) ─────
const recommendedPlaces = ref<ITripRecommendedPlace[]>([])
const loadRecommended = async () => {
  try {
    recommendedPlaces.value = await tripPlansService.recommendedPlaces(props.planId, props.item.id)
  } catch {
    recommendedPlaces.value = []
  }
}
watch(
  () => props.item.places.length,
  loadRecommended,
  { immediate: true }
)
const addRecommended = (rec: ITripRecommendedPlace) => {
  emit('add-place', {
    addressId: rec.addressId,
    title: rec.title,
    latitude: rec.latitude,
    longitude: rec.longitude,
    photoUrl: rec.photoUrl,
    typeOfAdress: rec.typeOfAdress
  })
}
</script>

<style scoped>
.trip-block-card {
  background: rgb(var(--v-theme-surface));
  border-radius: 16px;
  border: 1px solid rgba(var(--v-border-color), 0.1);
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.06);
  padding: 16px;
}

.trip-block-card__header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
}

.trip-block-card__title-input {
  max-width: 260px;
}

.trip-item-drag-handle {
  cursor: grab;
}

.trip-block-card__note-readonly {
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.trip-block-card__recommended {
  display: flex;
  gap: 8px;
  overflow-x: auto;
  padding-bottom: 4px;
}

.trip-recommended-card {
  position: relative;
  flex: 0 0 96px;
  width: 96px;
}

/* `variant="elevated"` seul se fondait dans une photo claire (peu de contraste) — fond blanc
   translucide + ombre pour rester lisible quelle que soit la photo derrière. */
.trip-recommended-card__add {
  position: absolute;
  top: 2px;
  right: 2px;
  background: rgba(255, 255, 255, 0.85) !important;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.45);
}
</style>
