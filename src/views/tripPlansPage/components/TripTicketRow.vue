<template>
  <div class="trip-ticket-row">
    <!-- Ligne du titre (poignée, transport, trajet, modifier / supprimer), puis le détail sur toute la
         largeur. -->
    <div class="trip-ticket-row__head">
      <v-icon v-if="canEdit && !isEditing && !hideDragHandle" :icon="mdiDrag" size="18" class="trip-ticket-drag-handle" />
      <v-icon :icon="transportIcon" size="18" color="primary" />
      <span class="trip-ticket-row__route">{{ isEditing ? 'Modifier le billet' : routeLabel }}</span>
      <!-- Prix en un coup d'œil (détail en dessous s'il y a un partage). -->
      <span v-if="ticket.amount && !isEditing" class="trip-ticket-row__price-pill">{{ shortTripPrice(ticket.amount, ticket.currency, ticket.priceMode) }}</span>
      <template v-if="canEdit && !isEditing">
        <v-btn :icon="mdiPencil" size="x-small" variant="text" aria-label="Modifier le billet" @click="onStartEdit" />
        <v-btn :icon="mdiClose" size="x-small" variant="text" aria-label="Supprimer le billet" @click="emit('remove')" />
      </template>
    </div>
    <div class="trip-ticket-row__body">
      <template v-if="!isEditing">
        <!-- Note : même encadré que la note d'une adresse (TripPlaceRow.vue). -->
        <p v-if="ticket.noteText" class="trip-ticket-row__note-readonly">{{ ticket.noteText }}</p>
        <p v-if="priceDetail" class="trip-ticket-row__price">
          <v-icon :icon="mdiCashMultiple" size="14" />
          {{ priceDetail }}
        </p>
        <!-- Voiture : détail du prix. -->
        <p v-if="ticket.transportType === 'car' && (ticket.fuelAmount || ticket.tollAmount || ticket.rentalAmount)" class="trip-ticket-row__car-costs">
          <span v-if="ticket.rentalAmount"><v-icon :icon="mdiCarKey" size="13" /> Location {{ ticket.rentalAmount }} {{ currencySymbol(ticket.currency) }}</span>
          <span v-if="ticket.fuelAmount"><v-icon :icon="mdiGasStation" size="13" /> Carburant ≈ {{ ticket.fuelAmount }} {{ currencySymbol(ticket.currency) }}</span>
          <span v-if="ticket.tollAmount"><v-icon :icon="mdiBoomGate" size="13" /> Péages {{ ticket.tollAmount }} {{ currencySymbol(ticket.currency) }}</span>
        </p>
        <!-- Qui vient (« J'y vais »). -->
        <TripParticipants
          kind="ticket"
          :id="ticket.id"
          :participant-ids="ticket.payerParticipantIds"
          :participants="participants"
          :can-edit="canEdit"
          :empty-label="ticket.amount && ticket.priceMode === 'total' ? 'Tout le monde' : undefined"
        />
        <!-- Fichiers du billet (PDF ou photo), un par voyageur ou pour le groupe. -->
        <TripFileChips v-if="ticket.files.length || canEdit" kind="ticket" :owner-id="ticket.id" :files="ticket.files" :participants="participants" :can-edit="canEdit">
          <TripFileAttach v-if="canEdit" kind="ticket" :owner-id="ticket.id" :files-count="ticket.files.length" :participants="participants" />
        </TripFileChips>
      </template>

      <template v-else>
        <div class="d-flex align-center ga-2 mb-2 flex-wrap">
          <v-select v-model="draftTransportType" :items="TRANSPORT_OPTIONS" density="compact" hide-details label="Type" style="max-width: 130px" />
          <!-- Trajet entre deux étapes : sa date (comprise dans le voyage). -->
          <BaseInputDate
            v-if="withDate"
            v-model:selected-dates="draftDate"
            :datepicker="{ min: dateBounds.min, max: dateBounds.max }"
            label="Date"
            style="max-width: 190px"
          />
        </div>
        <div class="d-flex align-center ga-2 mb-2 flex-wrap">
          <BaseInputTextFields v-model="draftDeparturePlace" label="Départ (lieu)" density="compact" hide-details style="max-width: 180px" />
          <TripTimeSelect v-model="draftDepartureTime" label="Heure de départ" density="compact" hide-details style="max-width: 170px" />
        </div>
        <div class="d-flex align-center ga-2 mb-2 flex-wrap">
          <BaseInputTextFields v-model="draftArrivalPlace" label="Arrivée (lieu)" density="compact" hide-details style="max-width: 180px" />
          <TripTimeSelect v-model="draftArrivalTime" label="Heure d'arrivée" density="compact" hide-details style="max-width: 170px" />
        </div>
        <BaseInputTextarea
          v-model="draftNoteText"
          label="Note"
          placeholder="Note libre (ex: numéro de réservation)"
          persistent-placeholder
          :max-length="NOTE_MAX_LENGTH"
          :max-lines="NOTE_MAX_LINES"
          class="mb-2"
        />
        <div class="price-mode">
          <button type="button" class="price-mode__btn" :class="{ 'price-mode__btn--active': draftPriceMode === 'per_person' }" @click="draftPriceMode = 'per_person'">
            Par personne
          </button>
          <button type="button" class="price-mode__btn" :class="{ 'price-mode__btn--active': draftPriceMode === 'total' }" @click="draftPriceMode = 'total'">
            Total
          </button>
        </div>
        <!-- Voiture : location + carburant estimé + péages (le prix est leur somme). -->
        <div v-if="isCar" class="d-flex align-center ga-2 flex-wrap mt-2">
          <BaseInputTextFields v-model.number="draftRental" type="number" min="0" label="Location" :prepend-inner-icon="mdiCarKey" density="compact" hide-details style="max-width: 150px" />
          <BaseInputTextFields v-model.number="draftFuel" type="number" min="0" label="Carburant (estimé)" :prepend-inner-icon="mdiGasStation" density="compact" hide-details style="max-width: 190px" />
          <BaseInputTextFields v-model.number="draftToll" type="number" min="0" label="Péages" :prepend-inner-icon="mdiBoomGate" density="compact" hide-details style="max-width: 150px" />
          <v-select v-model="draftCurrency" :items="TRIP_CURRENCY_OPTIONS" density="compact" hide-details style="max-width: 90px" />
        </div>
        <div v-else class="d-flex align-center ga-2 flex-wrap mt-2">
          <BaseInputTextFields v-model.number="draftAmount" type="number" min="0" :label="draftPriceMode === 'per_person' ? 'Prix par personne' : 'Prix total'" density="compact" hide-details style="max-width: 150px" />
          <v-select v-model="draftCurrency" :items="TRIP_CURRENCY_OPTIONS" density="compact" hide-details style="max-width: 90px" />
        </div>
        <p v-if="isCar && carTotal" class="price-mode__hint">Total : {{ carTotal }} {{ currencySymbol(draftCurrency) }}</p>
        <p class="price-mode__hint">
          {{ draftPriceMode === 'per_person' ? 'Chaque personne inscrite paie ce prix.' : 'Partagé entre les personnes inscrites (tout le monde si personne).' }}
        </p>
        <div class="mb-2" />
        <div class="d-flex ga-2">
          <BaseBtnPrimary text="Annuler" variant="outlined" size="small" @click="onCancel" />
          <BaseBtnPrimary text="Valider" size="small" @click="onValidate" />
        </div>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import BaseInputTextarea from '@/components/ui-kit/form/BaseInputTextarea.vue'
import BaseInputTextFields from '@/components/ui-kit/form/BaseInputTextFields.vue'
import { TRANSPORT_OPTIONS, getTransportIcon } from '@/views/tripPlansPage/tripTransportConfig'
import { TRIP_CURRENCY_OPTIONS, type ITripParticipant, type ITripPriceMode, type ITripTicket, type ITripTransportType } from '@/views/tripPlansPage/interfaces/ITripPlan'
import BaseInputDate from '@/components/ui-kit/customs/base-input-date/BaseInputDate.vue'
import { currencySymbol, formatTripPrice, shortTripPrice } from '@/views/tripPlansPage/tripPrice'
import { dateToISO, parseDashDate, tripStageDateBounds } from '@/views/tripPlansPage/tripDays'
import TripParticipants from './TripParticipants.vue'
import TripTimeSelect from './TripTimeSelect.vue'
import TripFileAttach from './TripFileAttach.vue'
import TripFileChips from './TripFileChips.vue'
import { mdiBoomGate, mdiCarKey, mdiCashMultiple, mdiClose, mdiDrag, mdiGasStation, mdiPencil } from '@mdi/js'
import { computed, ref, watch } from 'vue'

const NOTE_MAX_LENGTH = 150
const NOTE_MAX_LINES = 3

const props = defineProps<{
  ticket: ITripTicket
  participants: ITripParticipant[]
  canEdit: boolean
  // Trajet entre deux étapes (TripTransferCard.vue) : date à choisir, bornée par le voyage ; la
  // poignée est celle de la carte du trajet.
  withDate?: boolean
  planStartDate?: string
  planEndDate?: string
  hideDragHandle?: boolean
}>()

// « Turin (08:15) → Florence (12:30) », ou « Billet à compléter » tant que rien n'est renseigné.
const routeLabel = computed(() => {
  const { departurePlace, arrivalPlace, departureTime, arrivalTime } = props.ticket
  if (!departurePlace && !arrivalPlace && !departureTime && !arrivalTime) return props.canEdit ? 'Billet à compléter (crayon)' : 'Billet'
  const end = (place?: string, time?: string) => `${place || '?'}${time ? ` (${time})` : ''}`
  const route = `${end(departurePlace, departureTime)} → ${end(arrivalPlace, arrivalTime)}`
  return props.withDate && props.ticket.dayDate ? `${shortDate(props.ticket.dayDate)} · ${route}` : route
})

// Détail du prix sous le titre, seulement s'il apporte plus que la pastille (nombre d'inscrits, part
// de chacun).
const priceDetail = computed(() => {
  const t = props.ticket
  if (!t.amount) return ''
  const detail = formatTripPrice(t.amount, t.currency, t.priceMode, t.payerParticipantIds, props.participants)
  return detail.includes(' · ') ? detail : ''
})

const shortDate = (iso: string) => {
  const date = parseDashDate(iso.split('-').reverse().join('/'))
  if (!date) return iso
  const label = date.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })
  return label.charAt(0).toUpperCase() + label.slice(1)
}
const dateBounds = computed(() => tripStageDateBounds(props.planStartDate, props.planEndDate))
const dateOf = (iso?: string) => {
  const date = iso ? parseDashDate(iso.split('-').reverse().join('/')) : undefined
  return date ? [date] : []
}

const emit = defineEmits<{
  update: [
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
      dayDate?: string | null
      fuelAmount?: number | null
      tollAmount?: number | null
      rentalAmount?: number | null
    }
  ]
  remove: []
}>()

const isEditing = ref(false)
const draftTransportType = ref<ITripTransportType>(props.ticket.transportType)
const draftDeparturePlace = ref(props.ticket.departurePlace ?? '')
const draftArrivalPlace = ref(props.ticket.arrivalPlace ?? '')
const draftDepartureTime = ref(props.ticket.departureTime ?? '')
const draftArrivalTime = ref(props.ticket.arrivalTime ?? '')
const draftNoteText = ref(props.ticket.noteText ?? '')
const draftAmount = ref<number | null>(props.ticket.amount ?? null)
const draftCurrency = ref(props.ticket.currency)
// Pas encore de prix : « par personne » par défaut (un billet plus ancien est lu comme « total ») ;
// en voiture, « total » (carburant et péages partagés entre les passagers).
const defaultPriceMode = (t: ITripTicket): ITripPriceMode => (t.amount ? t.priceMode : t.transportType === 'car' ? 'total' : 'per_person')
const draftPriceMode = ref<ITripPriceMode>(defaultPriceMode(props.ticket))
const draftDate = ref<Date[]>(dateOf(props.ticket.dayDate))
const draftFuel = ref<number | null>(props.ticket.fuelAmount ?? null)
const draftToll = ref<number | null>(props.ticket.tollAmount ?? null)
const draftRental = ref<number | null>(props.ticket.rentalAmount ?? null)
const isCar = computed(() => draftTransportType.value === 'car')
const toNumber = (value: number | null | string) => (value === null || value === '' ? null : Math.max(0, Number(value)))
const carTotal = computed(() => {
  const parts = [toNumber(draftRental.value), toNumber(draftFuel.value), toNumber(draftToll.value)]
  return parts.every((p) => p === null) ? 0 : Math.round(parts.reduce<number>((sum, p) => sum + (p ?? 0), 0) * 100) / 100
})
// Passage en voiture sans prix : « total » proposé.
watch(isCar, (car) => {
  if (car && !props.ticket.amount) draftPriceMode.value = 'total'
})

const transportIcon = computed(() => getTransportIcon(props.ticket.transportType))


watch(
  () => props.ticket,
  (t) => {
    if (isEditing.value) return
    draftTransportType.value = t.transportType
    draftDeparturePlace.value = t.departurePlace ?? ''
    draftArrivalPlace.value = t.arrivalPlace ?? ''
    draftDepartureTime.value = t.departureTime ?? ''
    draftArrivalTime.value = t.arrivalTime ?? ''
    draftNoteText.value = t.noteText ?? ''
    draftAmount.value = t.amount ?? null
    draftCurrency.value = t.currency
    draftPriceMode.value = defaultPriceMode(t)
    draftDate.value = dateOf(t.dayDate)
    draftFuel.value = t.fuelAmount ?? null
    draftToll.value = t.tollAmount ?? null
    draftRental.value = t.rentalAmount ?? null
  }
)

const onStartEdit = () => {
  isEditing.value = true
}

const onCancel = () => {
  isEditing.value = false
}

const onValidate = () => {
  emit('update', {
    transportType: draftTransportType.value,
    departurePlace: draftDeparturePlace.value.trim(),
    arrivalPlace: draftArrivalPlace.value.trim(),
    departureTime: draftDepartureTime.value,
    arrivalTime: draftArrivalTime.value,
    noteText: draftNoteText.value,
    // Voiture : le serveur calcule le prix (carburant + péages).
    ...(isCar.value
      ? { fuelAmount: toNumber(draftFuel.value), tollAmount: toNumber(draftToll.value), rentalAmount: toNumber(draftRental.value) }
      : { amount: toNumber(draftAmount.value), fuelAmount: null, tollAmount: null, rentalAmount: null }),
    ...(props.withDate ? { dayDate: draftDate.value[0] ? dateToISO(draftDate.value[0]) : null } : {}),
    currency: draftCurrency.value,
    priceMode: draftPriceMode.value
  })
  isEditing.value = false
}
</script>

<style scoped>
.price-mode {
  display: inline-flex;
  gap: 2px;
  padding: 3px;
  border-radius: var(--pm-radius-pill);
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
}

.price-mode__btn {
  padding: 4px 12px;
  border: none;
  border-radius: var(--pm-radius-pill);
  background: none;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-75));
  font-size: var(--pm-text-xs);
  font-weight: 700;
  cursor: pointer;
}

.price-mode__btn--active {
  background: rgb(var(--v-theme-surface));
  color: rgb(var(--v-theme-primary));
  box-shadow: var(--pm-shadow-sm);
}

.price-mode__hint {
  margin: 6px 0 0;
  font-size: var(--pm-text-xs);
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

.trip-ticket-row__price {
  display: flex;
  align-items: center;
  gap: 4px;
  margin: 6px 0 0;
  font-size: var(--pm-text-xs);
  font-weight: 600;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-75));
}

.trip-ticket-row__price-pill {
  flex-shrink: 0;
  padding: 1px 8px;
  border-radius: var(--pm-radius-pill);
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
  color: rgb(var(--v-theme-primary));
  font-size: var(--pm-text-xs);
  font-weight: 800;
  white-space: nowrap;
}

.trip-ticket-row__car-costs {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 12px;
  margin: 2px 0 0 18px;
  font-size: var(--pm-text-xs);
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

.trip-ticket-row {
  padding: 8px;
  border-radius: var(--pm-radius-sm);
  background: rgba(var(--v-theme-primary), var(--pm-alpha-4));
}

.trip-ticket-row__head {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.trip-ticket-row__route {
  flex: 1;
  min-width: 0;
  font-size: var(--pm-text-md);
  font-weight: 700;
  line-height: 1.3;
}

.trip-ticket-row__body {
  min-width: 0;
}

.trip-ticket-drag-handle {
  cursor: grab;
  margin-top: 2px;
}

.trip-ticket-row__note-readonly {
  margin: 6px 0 0;
  padding: 6px 8px;
  border-radius: var(--pm-radius-sm);
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-4));
  font-size: var(--pm-text-xs);
  line-height: 1.4;
  white-space: pre-line;
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
</style>
