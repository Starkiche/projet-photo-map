<template>
  <div class="trip-day" data-tour="trip-plan-day">
    <!-- Un jour de l'étape, en agenda : Matin, Midi, Après-midi, Soir (+ Nuit s'il y a du contenu),
         et à droite « À caler » (prévu ce jour-là, moment pas encore choisi). Chaque zone reçoit les
         billets et adresses glissés depuis « À visiter » (TripPlacePool.vue), une autre zone ou un
         autre jour (cf. tripPlaceDrag.ts). -->
    <header class="trip-day__head">
      <span class="trip-day__label">{{ dayLabel }}</span>
    </header>

    <div class="trip-day__columns">
    <div class="trip-day__agenda">
      <div v-for="slot in visibleSlots" :key="slot.value" class="trip-day__slot">
        <span class="trip-day__slot-label">
          <span class="trip-day__slot-name">
            <v-icon :icon="slot.icon" size="15" />
            {{ slot.label }}
          </span>
          <button v-if="canEdit" type="button" class="trip-day__note-add" :title="`Ajouter une note (${slot.label.toLowerCase()})`" @click="addingNote = slot.value">
            <v-icon :icon="mdiNotePlusOutline" size="15" />
          </button>
        </span>
        <div class="trip-day__slot-content">
          <!-- Adresses, billets et notes du moment, dans l'ordre (un train avant une adresse, une note
               après…), puis l'ajout d'une note. -->
          <draggable
            :model-value="entriesBySlot[slot.value]"
            :item-key="agendaEntryKey"
            :handle="AGENDA_HANDLE"
            :group="agendaGroup(itemId)"
            class="trip-day__zone"
            :class="{ 'trip-day__zone--empty': !entriesBySlot[slot.value].length, 'trip-day__zone--readonly': !canEdit }"
            :animation="200"
            :disabled="!canEdit"
            @change="(change: AgendaChange) => onChange(slot.value, change)"
          >
            <template #item="{ element }">
              <TripPlaceRow
                v-if="element.kind === 'place'"
                :place="element.place"
                :participants="participants"
                :can-edit="canEdit"
                @update="(data) => emit('update-place', element.id, data)"
                @remove="emit('remove-place', element.id)"
                @info="emit('place-info', element.place)"
              />
              <TripDayNote v-else-if="element.kind === 'note'" :note="element.note" :can-edit="canEdit" />
              <TripTicketRow
                v-else
                :ticket="element.ticket"
                :participants="participants"
                :can-edit="canEdit"
                @update="(data) => emit('update-ticket', element.id, data)"
                @remove="emit('remove-ticket', element.id)"
              />
            </template>
          </draggable>
          <TripDayNote v-if="addingNote === slot.value" :can-edit="canEdit" :item-id="itemId" :day-date="dayDate" :time-of-day="slot.value" @done="addingNote = null" />
        </div>
      </div>
    </div>

    <!-- « À caler » : ce jour-là, sans moment précis. -->
    <div class="trip-day__unset">
      <span class="trip-day__slot-label trip-day__unset-label">
        <span class="trip-day__slot-name">
          <v-icon :icon="mdiClockOutline" size="15" />
          À caler
        </span>
        <button v-if="canEdit" type="button" class="trip-day__note-add" title="Ajouter une note (à caler)" @click="addingNote = 'unset'">
          <v-icon :icon="mdiNotePlusOutline" size="15" />
        </button>
      </span>
      <!-- Adresses, billets et notes, dans l'ordre, puis l'ajout d'une note. -->
      <draggable
        :model-value="entriesBySlot.unset"
        :item-key="agendaEntryKey"
        :handle="AGENDA_HANDLE"
        :group="agendaGroup(itemId)"
        class="trip-day__zone trip-day__zone--unset"
        :class="{ 'trip-day__zone--empty': !entriesBySlot.unset.length, 'trip-day__zone--readonly': !canEdit }"
        :animation="200"
        :disabled="!canEdit"
        @change="(change: AgendaChange) => onChange(null, change)"
      >
        <template #item="{ element }">
          <TripPlaceRow
            v-if="element.kind === 'place'"
            :place="element.place"
            :participants="participants"
            :can-edit="canEdit"
            @update="(data) => emit('update-place', element.id, data)"
            @remove="emit('remove-place', element.id)"
            @info="emit('place-info', element.place)"
          />
          <TripDayNote v-else-if="element.kind === 'note'" :note="element.note" :can-edit="canEdit" />
          <TripTicketRow
            v-else
            :ticket="element.ticket"
            :participants="participants"
            :can-edit="canEdit"
            @update="(data) => emit('update-ticket', element.id, data)"
            @remove="emit('remove-ticket', element.id)"
          />
        </template>
      </draggable>
      <TripDayNote v-if="addingNote === 'unset'" :can-edit="canEdit" :item-id="itemId" :day-date="dayDate" :time-of-day="null" @done="addingNote = null" />
    </div>
    </div>

    <!-- Hébergement de la nuit (arrivée ce soir-là ou nuit suivante d'un séjour). -->
    <div class="trip-day__stay" data-tour="trip-plan-stay">
      <span class="trip-day__stay-label">
        <v-icon :icon="mdiBedOutline" size="15" />
        Hébergement
      </span>
      <TripStayCard v-if="nightStay" :stay="nightStay" :night-date="dayDate" :participants="participants" :can-edit="canEdit" />
      <button v-else-if="canEdit" type="button" class="trip-day__stay-add" @click="staysActions?.edit(itemId, dayDate)">
        <v-icon :icon="mdiPlus" size="15" />
        Ajouter un hébergement pour cette nuit
      </button>
      <span v-else class="trip-day__stay-none">—</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import TripPlaceRow from './TripPlaceRow.vue'
import TripTicketRow from './TripTicketRow.vue'
import { parseDashDate } from '@/views/tripPlansPage/tripDays'
import { TRIP_STAYS_KEY } from '@/views/tripPlansPage/tripPlaceDrag'
import { TIME_OF_DAY_OPTIONS } from '@/views/tripPlansPage/tripTimeOfDay'
import type { ITripDayNote, ITripParticipant, ITripPlace, ITripStay, ITripTicket, ITripTimeOfDay, ITripTransportType } from '@/views/tripPlansPage/interfaces/ITripPlan'
import TripStayCard from './TripStayCard.vue'
import {
  AGENDA_HANDLE,
  TRIP_AGENDA_KEY,
  agendaEntryKey,
  agendaGroup,
  handleAgendaChange,
  toAgendaEntries,
  type AgendaChange,
  type IAgendaEntry
} from '@/views/tripPlansPage/tripAgenda'
import TripDayNote from './TripDayNote.vue'
import { mdiBedOutline, mdiClockOutline, mdiNotePlusOutline, mdiPlus } from '@mdi/js'
import { format } from 'date-fns'
import { fr } from 'date-fns/locale'
import { computed, inject, ref } from 'vue'
import draggable from 'vuedraggable'

const props = defineProps<{
  itemId: number
  dayDate: string
  places: ITripPlace[]
  tickets: ITripTicket[]
  // Notes de cette journée (moments et « À caler »).
  notes: ITripDayNote[]
  // Hébergements de l'étape (celui de cette nuit est retrouvé ici).
  stays: ITripStay[]
  participants: ITripParticipant[]
  canEdit: boolean
}>()

const emit = defineEmits<{
  'update-place': [placeId: number, data: { noteText?: string; amount?: number | null; currency?: string; payerParticipantIds?: number[]; priceMode?: 'per_person' | 'total'; timeOfDay?: ITripTimeOfDay; typeOfAdress?: string[]; startTime?: string | null; endTime?: string | null }]
  'remove-place': [placeId: number]
  'place-info': [place: ITripPlace]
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
}>()


const dayLabel = computed(() => {
  const date = parseDashDate(props.dayDate.split('-').reverse().join('/'))
  if (!date) return props.dayDate
  const label = format(date, 'EEEE d MMMM', { locale: fr })
  return label.charAt(0).toUpperCase() + label.slice(1)
})

// Par moment ; sans moment : « À caler » (`unset`).
const bySlot = <T extends { timeOfDay?: ITripTimeOfDay }>(list: T[]) => {
  const result: Record<ITripTimeOfDay | 'unset', T[]> = { morning: [], noon: [], afternoon: [], evening: [], night: [], unset: [] }
  for (const element of list) result[element.timeOfDay ?? 'unset'].push(element)
  return result
}
const placesBySlot = computed(() => bySlot(props.places))
// Par moment : adresses et billets mêlés, dans leur ordre.
const entriesBySlot = computed(() => {
  const result = {} as Record<ITripTimeOfDay | 'unset', IAgendaEntry[]>
  for (const key of ['morning', 'noon', 'afternoon', 'evening', 'night', 'unset'] as const) {
    result[key] = toAgendaEntries(placesBySlot.value[key], ticketsBySlot.value[key], notesBySlot.value[key])
  }
  return result
})
const agenda = inject(TRIP_AGENDA_KEY, null)
// `slot` null : « À caler ».
const onChange = (slot: ITripTimeOfDay | null, change: AgendaChange) =>
  handleAgendaChange(
    entriesBySlot.value[slot ?? 'unset'],
    change,
    (entry, ordered) => agenda?.move(props.itemId, entry, { dayDate: props.dayDate, timeOfDay: slot }, ordered),
    (ordered) => agenda?.reorder(props.itemId, ordered)
  )
const notesBySlot = computed(() => bySlot(props.notes))
// Hébergement de cette nuit : arrivée ce jour-là ou avant, départ après.
const nightStay = computed(() => props.stays.find((s) => s.checkInDate <= props.dayDate && s.checkOutDate > props.dayDate))
const staysActions = inject(TRIP_STAYS_KEY, null)
// Moment où l'on ajoute une note (formulaire ouvert), `unset` : « À caler ».
const addingNote = ref<ITripTimeOfDay | 'unset' | null>(null)
const ticketsBySlot = computed(() => bySlot(props.tickets))

// Matin, Midi, Après-midi, Soir toujours affichés ; Nuit seulement s'il y a du contenu.
const visibleSlots = computed(() =>
  TIME_OF_DAY_OPTIONS.filter(
    (slot) => slot.value !== 'night' || placesBySlot.value.night.length || ticketsBySlot.value.night.length || notesBySlot.value.night.length
  )
)

</script>

<style scoped>
.trip-day {
  padding: 12px;
  border-radius: var(--pm-radius-lg);
  border: 1px solid rgba(var(--v-border-color), 0.12);
  background: rgb(var(--v-theme-surface));
}

.trip-day__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 8px;
}

.trip-day__label {
  font-size: var(--pm-text-lg);
  font-weight: 800;
}

/* Agenda à gauche, « À caler » à droite. */
.trip-day__columns {
  display: grid;
  grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr);
  gap: 12px;
}

.trip-day__unset {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 8px;
  border-radius: var(--pm-radius-md);
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-4));
}

.trip-day__stay {
  display: grid;
  grid-template-columns: 116px 1fr;
  align-items: center;
  gap: 8px;
  margin-top: 10px;
  padding-top: 10px;
  border-top: 1px solid rgba(var(--v-border-color), 0.15);
}

.trip-day__stay-label {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: var(--pm-text-xs);
  font-weight: 700;
  color: rgb(var(--v-theme-pmIndigo));
}

.trip-day__stay-add {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  padding: 8px;
  border-radius: var(--pm-radius-md);
  border: 1px dashed rgba(var(--v-theme-pmIndigo), var(--pm-alpha-50));
  background: none;
  color: rgb(var(--v-theme-pmIndigo));
  font-size: var(--pm-text-xs);
  font-weight: 700;
  cursor: pointer;
}

.trip-day__stay-add:hover {
  background: rgba(var(--v-theme-pmIndigo), var(--pm-alpha-8));
}

.trip-day__stay-none {
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-35));
}

.trip-day__slot-name {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

/* « + note » sous le nom du moment (ou à côté de « À caler »). */
.trip-day__note-add {
  display: grid;
  place-items: center;
  width: 24px;
  height: 22px;
  margin-top: 2px;
  border: 1px dashed rgba(var(--v-border-color), 0.4);
  border-radius: var(--pm-radius-sm);
  background: none;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-50));
  cursor: pointer;
}

.trip-day__note-add:hover {
  border-color: rgb(var(--v-theme-pmGold));
  color: rgb(var(--v-theme-pmOchre));
}

.trip-day__unset-label {
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  padding-top: 0;
}

/* Zone « À caler » : toute la hauteur de la colonne. */
.trip-day__zone--unset {
  flex: 1;
}

/* Agenda : un moment par ligne, libellé à gauche, billets puis adresses à droite. */
.trip-day__agenda {
  display: flex;
  flex-direction: column;
}

.trip-day__slot {
  display: grid;
  grid-template-columns: 96px 1fr;
  gap: 8px;
  padding: 6px 0;
}

.trip-day__slot + .trip-day__slot {
  border-top: 1px dashed rgba(var(--v-border-color), 0.18);
}

.trip-day__slot-label {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  padding-top: 8px;
  font-size: var(--pm-text-xs);
  font-weight: 700;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

.trip-day__slot-content {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}

.trip-day__zone {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-height: 36px;
  border-radius: var(--pm-radius-md);
}

/* Moment vide : zone de dépôt des adresses. */
.trip-day__zone--empty {
  border: 1px dashed rgba(var(--v-border-color), 0.3);
}

.trip-day__zone--empty:empty::before {
  content: 'Glissez une adresse ou un billet ici';
  display: block;
  padding: 8px 10px;
  font-size: var(--pm-text-xs);
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-35));
}

.trip-day__zone--readonly.trip-day__zone--empty:empty::before {
  content: '—';
}

@media (max-width: 700px) {
  .trip-day__columns {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 600px) {
  .trip-day__stay {
    grid-template-columns: 1fr;
  }

  .trip-day__slot {
    grid-template-columns: 1fr;
    gap: 4px;
  }

  .trip-day__slot-label {
    padding-top: 0;
  }
}
</style>
