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

    <!-- Découpage jour par jour (demande explicite) : un jour par date entre startDate/endDate, +
         un bucket "Non classé" pour les lieux existants sans jour assigné (migration) ou si le bloc
         n'a pas encore de dates. -->
    <TripDayCard
      v-if="unclassifiedPlaces.length || !days.length"
      :day-date="null"
      :places="unclassifiedPlaces"
      :tickets="[]"
      :participants="participants"
      :can-edit="canEdit"
      :recommended-places="recommendedPlaces"
      @add-place="(data) => emit('add-place', data)"
      @update-place="(placeId, data) => emit('update-place', placeId, data)"
      @remove-place="(placeId) => emit('remove-place', placeId)"
      @reorder-places="onReorderPlaces"
      @focus-place="(lat, lng, dayDate) => emit('focus-place', lat, lng, dayDate)"
      @detail="(addressId) => emit('detail', addressId)"
    />
    <TripDayCard
      v-for="day in days"
      :key="day"
      :day-date="day"
      :places="placesByDay[day] ?? []"
      :tickets="ticketsByDay[day] ?? []"
      :participants="participants"
      :can-edit="canEdit"
      :recommended-places="recommendedPlaces"
      @add-place="(data) => emit('add-place', data)"
      @update-place="(placeId, data) => emit('update-place', placeId, data)"
      @remove-place="(placeId) => emit('remove-place', placeId)"
      @reorder-places="onReorderPlaces"
      @focus-place="(lat, lng, dayDate) => emit('focus-place', lat, lng, dayDate)"
      @add-ticket="(dayDate) => emit('add-ticket', dayDate)"
      @update-ticket="(ticketId, data) => emit('update-ticket', ticketId, data)"
      @remove-ticket="(ticketId) => emit('remove-ticket', ticketId)"
      @reorder-tickets="(orderedIds) => emit('reorder-tickets', orderedIds)"
      @detail="(addressId) => emit('detail', addressId)"
    />
  </div>
</template>

<script setup lang="ts">
import BaseInputDate from '@/components/ui-kit/customs/base-input-date/BaseInputDate.vue'
import BaseInputTextarea from '@/components/ui-kit/form/BaseInputTextarea.vue'
import BaseInputTextFields from '@/components/ui-kit/form/BaseInputTextFields.vue'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import TripDayCard from './TripDayCard.vue'
import ModalConfirmShrinkTripBlock from './ModalConfirmShrinkTripBlock.vue'
import useModalStore from '@/stores/modalStore'
import { dateFormat } from '@/helpers/Date.helper'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { tripPlansService } from '@/services/tripPlansService'
import { getDaysBetween, parseDashDate } from '@/views/tripPlansPage/tripDays'
import {
  TRIP_CURRENCY_OPTIONS,
  type ITripItem,
  type ITripParticipant,
  type ITripPlace,
  type ITripRecommendedPlace,
  type ITripTicket,
  type ITripTimeOfDay,
  type ITripTransportType
} from '@/views/tripPlansPage/interfaces/ITripPlan'
import { mdiCity, mdiClose, mdiDrag, mdiPencil } from '@mdi/js'
import { computed, ref, watch } from 'vue'

const NOTE_MAX_LENGTH = 150
const NOTE_MAX_LINES = 3

const props = defineProps<{ item: ITripItem; planId: number; participants: ITripParticipant[]; canEdit: boolean }>()
const emit = defineEmits<{
  'update-item': [data: Record<string, unknown>]
  'remove-item': []
  'add-place': [
    data: { addressId?: number; title: string; latitude: number; longitude: number; photoUrl?: string; typeOfAdress?: string[]; dayDate?: string; timeOfDay?: ITripTimeOfDay }
  ]
  'update-place': [placeId: number, data: { noteText?: string; amount?: number | null; currency?: string; payerParticipantIds?: number[]; timeOfDay?: ITripTimeOfDay }]
  'remove-place': [placeId: number]
  'reorder-places': [orderedIds: number[]]
  'focus-place': [lat: number, lng: number, dayDate?: string]
  'add-ticket': [dayDate: string]
  'update-ticket': [
    ticketId: number,
    data: {
      transportType?: ITripTransportType
      departurePlace?: string
      arrivalPlace?: string
      departureTime?: string
      arrivalTime?: string
      noteText?: string
      amount?: number | null
      currency?: string
      payerParticipantIds?: number[]
    }
  ]
  'remove-ticket': [ticketId: number]
  'reorder-tickets': [orderedIds: number[]]
  detail: [addressId: number]
}>()

const { open } = useModalStore()
const maxDate = new Date(new Date().setFullYear(new Date().getFullYear() + 3))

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

const submitUpdate = (startDate?: string, endDate?: string) => {
  emit('update-item', {
    title: draftTitle.value.trim() || props.item.title,
    startDate,
    endDate,
    noteText: draftNoteText.value,
    amount: draftAmount.value !== null ? Math.max(0, draftAmount.value) : null,
    currency: draftCurrency.value,
    payerParticipantIds: draftPayerIds.value
  })
  isEditing.value = false
}

const onValidate = () => {
  const [start, end] = draftDatesRange.value
  const nextStartDate = start ? dateFormat(start) : undefined
  const nextEndDate = end ? dateFormat(end) : undefined

  // Réduction de la plage de dates (demande explicite) : avertir avant de supprimer les lieux/
  // billets rattachés aux jours qui vont disparaître — calculé localement (jours déjà en mémoire
  // dans props.item), le backend applique la suppression réelle au moment du PATCH (source de
  // vérité, cf. tripPlans.ts::updateItem).
  const nextDays = new Set(nextStartDate && nextEndDate ? getDaysBetween(nextStartDate, nextEndDate) : [])
  const currentDays = getDaysBetween(props.item.startDate, props.item.endDate)
  const isShrinking = currentDays.length > 0 && currentDays.some((d) => !nextDays.has(d))
  if (isShrinking) {
    const placesCount = props.item.places.filter((p) => p.dayDate && !nextDays.has(p.dayDate)).length
    const ticketsCount = props.item.tickets.filter((t) => !nextDays.has(t.dayDate)).length
    if (placesCount > 0 || ticketsCount > 0) {
      open({
        component: ModalConfirmShrinkTripBlock,
        componentProps: { placesCount, ticketsCount, onConfirm: () => submitUpdate(nextStartDate, nextEndDate) }
      })
      return
    }
  }
  submitUpdate(nextStartDate, nextEndDate)
}

const onReorderPlaces = (orderedIds: number[]) => {
  emit('reorder-places', orderedIds)
}

// ─── Découpage jour par jour (demande explicite) ─────
const days = computed(() => getDaysBetween(props.item.startDate, props.item.endDate))
const unclassifiedPlaces = computed(() => props.item.places.filter((p) => !p.dayDate))
const placesByDay = computed(() => {
  const byDay: Record<string, ITripPlace[]> = {}
  for (const place of props.item.places) {
    if (!place.dayDate) continue
    ;(byDay[place.dayDate] ??= []).push(place)
  }
  return byDay
})
const ticketsByDay = computed(() => {
  const byDay: Record<string, ITripTicket[]> = {}
  for (const ticket of props.item.tickets) {
    ;(byDay[ticket.dayDate] ??= []).push(ticket)
  }
  return byDay
})
// ─── Lieux recommandés (mes adresses + toutes les autres, cf. tripPlans.ts::recommendedPlaces) —
// chargés une seule fois par bloc (pas par jour), transmis en prop à chaque TripDayCard pour ne pas
// multiplier les appels réseau. ─────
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
</style>
