<template>
  <div
    class="trip-block-card"
    :class="{ 'trip-block-card--active': active }"
    role="button"
    tabindex="0"
    :aria-pressed="!!active"
    @click="emit('activate')"
    @keydown.enter.self.prevent="emit('activate')"
    @keydown.space.self.prevent="emit('activate')"
  >
    <!-- `active` : étape affichée dans le panneau « Ajouter des adresses » (PC) ; un clic sur l'étape
         la sélectionne. -->
    <div class="trip-block-card__header">
      <v-icon v-if="canEdit && !isEditing" :icon="mdiDrag" class="trip-item-drag-handle" size="20" />
      <span class="trip-block-card__icon"><v-icon :icon="mdiCity" size="20" /></span>
      <BaseInputTextFields v-if="isEditing" v-model="draftTitle" density="compact" hide-details class="trip-block-card__title-input" />
      <div v-else class="trip-block-card__heading">
        <span class="trip-block-card__title">{{ item.title || 'Sans titre' }}</span>
        <span class="trip-block-card__meta">
          <template v-if="item.startDate || item.endDate">{{ formatTripDates(item.startDate, item.endDate) }}</template>
          <template v-else>Dates à définir</template>
          <span v-if="days.length > 1" class="trip-block-card__chip">{{ days.length }} jours</span>
          <span v-if="item.places.length" class="trip-block-card__chip">{{ item.places.length }} adresse{{ item.places.length > 1 ? 's' : '' }}</span>
        </span>
      </div>
      <v-spacer />
      <template v-if="canEdit && !isEditing">
        <PmIconBtn :icon="mdiPencil" label="Modifier" size="sm" @click="onStartEdit" />
        <PmIconBtn :icon="mdiClose" label="Fermer" size="sm" @click="emit('remove-item')" />
      </template>
    </div>

    <template v-if="!isEditing">
      <p v-if="item.noteText" class="trip-block-card__note-readonly">{{ item.noteText }}</p>
      <BaseTypography
        v-if="item.amount"
        :text="`Budget : ${item.amount} ${item.currency}`"
        :variant="ITypographyVariant.body2"
        class="text-medium-emphasis mb-3"
      />
    </template>

    <template v-else>
      <div class="mb-3">
        <BaseInputDate v-model:selected-dates="draftDatesRange" :datepicker="{ multiple: 'range', min: dateBounds.min, max: dateBounds.max }" label="Dates" />
        <BaseTypography v-if="datesError" :text="datesError" :variant="ITypographyVariant.caption" class="text-red mt-1" />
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
          placeholder="Pour tout le monde"
          style="max-width: 220px"
        />
      </div>
      <div class="d-flex ga-2 mb-3">
        <PmBtn variant="outline" size="sm" text="Annuler" @click="onCancel" />
        <PmBtn size="sm" text="Valider" @click="onValidate" />
      </div>
    </template>

    <!-- « À visiter » (adresses sans jour) : en haut de l'étape sur mobile ; sur PC dans le panneau de
         droite (TripPlanDetailPage.vue). Puis l'agenda de chaque jour, où on les glisse. -->
    <TripPlacePool
      v-if="showPool"
      :item-id="item.id"
      :stage-title="item.title || 'cette étape'"
      :places="poolPlaces"
      :tickets="poolTickets"
      :all-places="item.places"
      :participants="participants"
      :can-edit="canEdit"
      :has-days="days.length > 0"
      :recommended-places="recommendedPlaces"
      @add-place="(data) => emit('add-place', data)"
      @update-place="(placeId, data) => emit('update-place', placeId, data)"
      @remove-place="(placeId) => emit('remove-place', placeId)"
      @place-info="(place) => emit('place-info', place)"
      @recommendation-info="(rec) => emit('recommendation-info', rec)"
      @add-ticket="emit('add-ticket')"
      @update-ticket="(ticketId, data) => emit('update-ticket', ticketId, data)"
      @remove-ticket="(ticketId) => emit('remove-ticket', ticketId)"
    />
    <p v-if="!days.length" class="trip-block-card__no-days">
      Ajoutez des dates à l'étape (crayon) pour organiser ces adresses jour par jour.
    </p>

    <div v-else class="trip-block-card__days">
      <TripDayCard
        v-for="day in days"
        :key="day"
        :item-id="item.id"
        :day-date="day"
        :places="placesByDay[day] ?? []"
        :tickets="ticketsByDay[day] ?? []"
        :notes="item.dayNotes.filter((n) => n.dayDate === day)"
        :stays="item.stays"
        :participants="participants"
        :can-edit="canEdit"
        @update-place="(placeId, data) => emit('update-place', placeId, data)"
        @remove-place="(placeId) => emit('remove-place', placeId)"
        @place-info="(place) => emit('place-info', place)"
        @update-ticket="(ticketId, data) => emit('update-ticket', ticketId, data)"
        @remove-ticket="(ticketId) => emit('remove-ticket', ticketId)"
      />
    </div>

    <!-- Billet pour la suite du voyage (train, avion, voiture…) : trajet ajouté juste après l'étape. -->
    <button v-if="canEdit" type="button" class="trip-block-card__transfer" @click.stop="emit('add-transfer')">
      <v-icon :icon="mdiTransitConnectionVariant" size="18" />
      Ajouter un trajet vers l'étape suivante
    </button>
  </div>
</template>

<script setup lang="ts">
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import BaseInputDate from '@/components/ui-kit/customs/base-input-date/BaseInputDate.vue'
import BaseInputTextarea from '@/components/ui-kit/form/BaseInputTextarea.vue'
import BaseInputTextFields from '@/components/ui-kit/form/BaseInputTextFields.vue'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import TripDayCard from './TripDayCard.vue'
import TripPlacePool from './TripPlacePool.vue'
import type { IPlaceDropTarget } from '@/views/tripPlansPage/tripPlaceDrag'
import ModalConfirmShrinkTripBlock from './ModalConfirmShrinkTripBlock.vue'
import useModalStore from '@/stores/modalStore'
import { dateFormat } from '@/helpers/Date.helper'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { formatTripDates, getDaysBetween, parseDashDate, tripStageDateBounds, tripStageDatesError } from '@/views/tripPlansPage/tripDays'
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
import { mdiCity, mdiClose, mdiDrag, mdiPencil, mdiTransitConnectionVariant } from '@mdi/js'
import { computed, ref, watch } from 'vue'

const NOTE_MAX_LENGTH = 150
const NOTE_MAX_LINES = 3

// `planStartDate` / `planEndDate` : dates du voyage, bornes des dates de l'étape.
const props = defineProps<{
  item: ITripItem
  planId: number
  participants: ITripParticipant[]
  canEdit: boolean
  planStartDate?: string
  planEndDate?: string
  // Adresses conseillées de l'étape (chargées par la page).
  recommendedPlaces: ITripRecommendedPlace[]
  // « À visiter » dans l'étape (mobile) ; sur PC il est dans le panneau de droite.
  showPool: boolean
  active?: boolean
}>()
const emit = defineEmits<{
  'update-item': [data: Record<string, unknown>]
  'remove-item': []
  'add-transfer': []
  'add-place': [
    data: { addressId?: number; title: string; latitude?: number; longitude?: number; addressText?: string; photoUrl?: string; typeOfAdress?: string[]; dayDate?: string; timeOfDay?: ITripTimeOfDay }
  ]
  'update-place': [placeId: number, data: { noteText?: string; amount?: number | null; currency?: string; payerParticipantIds?: number[]; priceMode?: 'per_person' | 'total'; timeOfDay?: ITripTimeOfDay; typeOfAdress?: string[]; startTime?: string | null; endTime?: string | null }]
  'remove-place': [placeId: number]
  'reorder-places': [orderedIds: number[]]
  'move-place': [placeId: number, target: IPlaceDropTarget, orderedIds: number[]]
  'place-info': [place: ITripPlace]
  'recommendation-info': [rec: ITripRecommendedPlace]
  activate: []
  // Nouveau billet, dans « À visiter ».
  'add-ticket': []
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
      priceMode?: 'per_person' | 'total'
    }
  ]
  'remove-ticket': [ticketId: number]
  'reorder-tickets': [orderedIds: number[]]
  'move-ticket': [ticketId: number, target: IPlaceDropTarget, orderedIds: number[]]
}>()

const { open } = useModalStore()
// Dates de l'étape : comprises entre le départ et le retour du voyage.
const dateBounds = computed(() => tripStageDateBounds(props.planStartDate, props.planEndDate))
const datesError = ref('')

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
  datesError.value = tripStageDatesError(start, end, props.planStartDate, props.planEndDate) ?? ''
  if (datesError.value) return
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
    const ticketsCount = props.item.tickets.filter((t) => t.dayDate && !nextDays.has(t.dayDate)).length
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


// ─── Découpage jour par jour (demande explicite) ─────
const days = computed(() => getDaysBetween(props.item.startDate, props.item.endDate))
// « À visiter » : adresses sans jour, ou d'un jour qui n'est plus dans les dates de l'étape.
const poolPlaces = computed(() => props.item.places.filter((p) => !p.dayDate || !days.value.includes(p.dayDate)))
const placesByDay = computed(() => {
  const byDay: Record<string, ITripPlace[]> = {}
  for (const place of props.item.places) {
    if (!place.dayDate) continue
    ;(byDay[place.dayDate] ??= []).push(place)
  }
  return byDay
})
// Billets sans jour (ou d'un jour hors des dates de l'étape) : dans « À visiter ».
const poolTickets = computed(() => props.item.tickets.filter((t) => !t.dayDate || !days.value.includes(t.dayDate)))
const ticketsByDay = computed(() => {
  const byDay: Record<string, ITripTicket[]> = {}
  for (const ticket of props.item.tickets) {
    if (!ticket.dayDate) continue
    ;(byDay[ticket.dayDate] ??= []).push(ticket)
  }
  return byDay
})


</script>

<style scoped>
.trip-block-card {
  background: rgb(var(--v-theme-surface));
  border-radius: var(--pm-radius-lg);
  border: 1px solid rgba(var(--v-border-color), 0.1);
  transition: border-color 0.2s, box-shadow 0.2s;
  box-shadow: var(--pm-shadow-strong);
  padding: 16px;
}

.trip-block-card--active {
  border-color: rgba(var(--v-theme-primary), var(--pm-alpha-60));
  box-shadow: var(--pm-ring-focus), var(--pm-shadow-strong);
}

.trip-block-card__header {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 12px;
}

.trip-block-card__icon {
  flex-shrink: 0;
  display: grid;
  place-items: center;
  width: 38px;
  height: 38px;
  border-radius: var(--pm-radius-md);
  color: rgb(var(--v-theme-pmWhite));
  background: linear-gradient(135deg, rgb(var(--v-theme-primary)), rgb(var(--v-theme-pmForest)));
}

.trip-block-card__heading {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.trip-block-card__title {
  font-size: var(--pm-text-xl);
  font-weight: 800;
  line-height: 1.2;
  overflow-wrap: anywhere;
}

.trip-block-card__meta {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 2px;
  font-size: var(--pm-text-sm);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.trip-block-card__chip {
  padding: 0 7px;
  border-radius: var(--pm-radius-pill);
  font-size: var(--pm-text-2xs);
  font-weight: 800;
  color: rgb(var(--v-theme-primaryText));
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
}

.trip-block-card__title-input {
  max-width: 260px;
}

.trip-block-card__no-days {
  margin: 10px 2px 0;
  font-size: var(--pm-text-sm);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.trip-block-card__transfer {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  width: 100%;
  margin-top: 12px;
  padding: 9px;
  border-radius: var(--pm-radius-md);
  border: 1px dashed rgba(var(--v-theme-primary), var(--pm-alpha-50));
  background: none;
  color: rgb(var(--v-theme-primaryText));
  font-size: var(--pm-text-sm);
  font-weight: 700;
  cursor: pointer;
}

.trip-block-card__transfer:hover {
  background: rgba(var(--v-theme-primary), var(--pm-alpha-8));
}

.trip-block-card__days {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: 12px;
}

.trip-item-drag-handle {
  cursor: grab;
}

.trip-block-card__note-readonly {
  margin: 0 0 12px;
  padding: 10px 12px;
  border-radius: var(--pm-radius-md);
  background: rgba(var(--v-theme-primary), var(--pm-alpha-8));
  font-size: var(--pm-text-md);
  line-height: 1.45;
  white-space: pre-line;
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
</style>
