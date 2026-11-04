<template>
  <div class="tp-entry">
    <!-- Adresse ou billet de l'aperçu (lecture seule, cf. TripPlanPreviewPage.vue). -->
    <span class="tp-entry__icon" :style="{ background: color }">
      <v-icon :icon="icon" size="13" color="pmWhite" />
    </span>
    <div class="tp-entry__body">
      <template v-if="entry.kind === 'place'">
        <p class="tp-entry__title">
          {{ entry.place.title }}
          <span v-if="entry.place.typeOfAdress[0]" class="tp-entry__tag">{{ entry.place.typeOfAdress[0] }}</span>
        </p>
        <p v-if="entry.place.startTime || entry.place.endTime" class="tp-entry__line tp-entry__clock">{{ formatClockRange(entry.place.startTime, entry.place.endTime) }}</p>
        <p v-if="entry.place.addressText" class="tp-entry__line">{{ entry.place.addressText }}</p>
        <p v-if="entry.place.noteText" class="tp-entry__line tp-entry__note">{{ entry.place.noteText }}</p>
        <p v-if="entry.place.amount" class="tp-entry__line">
          {{ formatTripPrice(entry.place.amount, entry.place.currency, entry.place.priceMode, entry.place.payerParticipantIds, participants) }}
        </p>
        <TripPreviewPeople :ids="entry.place.payerParticipantIds" :participants="participants" />
        <p v-if="entry.place.files.length" class="tp-entry__line">{{ filesLabel(entry.place.files.length) }}</p>
      </template>
      <template v-else>
        <p class="tp-entry__title">
          {{ ticketRoute }}
          <span class="tp-entry__tag">{{ transportLabel }}</span>
        </p>
        <p v-if="entry.ticket.noteText" class="tp-entry__line tp-entry__note">{{ entry.ticket.noteText }}</p>
        <p v-if="entry.ticket.amount" class="tp-entry__line">
          {{ formatTripPrice(entry.ticket.amount, entry.ticket.currency, entry.ticket.priceMode, entry.ticket.payerParticipantIds, participants) }}
          <template v-if="entry.ticket.transportType === 'car' && carCosts">({{ carCosts }})</template>
        </p>
        <TripPreviewPeople :ids="entry.ticket.payerParticipantIds" :participants="participants" />
        <p v-if="entry.ticket.files.length" class="tp-entry__line">{{ filesLabel(entry.ticket.files.length) }}</p>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import { getAdresseTypeConfig } from '@/views/adressesPage/adresseTypeConfig'
import { formatClockRange } from '@/views/tripPlansPage/tripTimeOfDay'
import type { IAdresseType } from '@/views/adressesPage/interfaces/IAdresseType'
import type { ITripParticipant } from '@/views/tripPlansPage/interfaces/ITripPlan'
import type { IAgendaEntry } from '@/views/tripPlansPage/tripAgenda'
import { currencySymbol, formatTripPrice } from '@/views/tripPlansPage/tripPrice'
import { TRANSPORT_OPTIONS, getTransportIcon } from '@/views/tripPlansPage/tripTransportConfig'
import { computed } from 'vue'
import TripPreviewPeople from './TripPreviewPeople.vue'
import { PALETTE } from '@/assets/styles/palette'

const props = defineProps<{ entry: Exclude<IAgendaEntry, { kind: 'note' }>; participants: ITripParticipant[]; showDate?: boolean }>()

const icon = computed(() =>
  props.entry.kind === 'place' ? getAdresseTypeConfig(props.entry.place.typeOfAdress[0] as IAdresseType | undefined).icon : getTransportIcon(props.entry.ticket.transportType)
)
const color = computed(() => {
  if (props.entry.kind === 'ticket') return PALETTE.pmGreen
  const hex = getAdresseTypeConfig(props.entry.place.typeOfAdress[0] as IAdresseType | undefined).hexColor
  return hex === PALETTE.pmBlack ? PALETTE.pmSlate : hex
})

// Voiture : « location 250 €, carburant ≈ 62 €, péages 24 € ».
const carCosts = computed(() => {
  if (props.entry.kind !== 'ticket') return ''
  const { rentalAmount, fuelAmount, tollAmount, currency } = props.entry.ticket
  const unit = currencySymbol(currency)
  return [
    rentalAmount ? `location ${rentalAmount} ${unit}` : '',
    fuelAmount ? `carburant ≈ ${fuelAmount} ${unit}` : '',
    tollAmount ? `péages ${tollAmount} ${unit}` : ''
  ]
    .filter(Boolean)
    .join(', ')
})

const transportLabel = computed(() => {
  const entry = props.entry
  return entry.kind === 'ticket' ? (TRANSPORT_OPTIONS.find((o) => o.value === entry.ticket.transportType)?.title ?? 'Billet') : ''
})

const shortDate = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number)
  if (!y || !m || !d) return iso
  const label = new Date(y, m - 1, d).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })
  return label.charAt(0).toUpperCase() + label.slice(1)
}

// « Turin (09:05) → Florence (11:59) », précédé de la date pour un trajet entre deux étapes.
const ticketRoute = computed(() => {
  if (props.entry.kind !== 'ticket') return ''
  const { departurePlace, arrivalPlace, departureTime, arrivalTime, dayDate } = props.entry.ticket
  const end = (place?: string, time?: string) => `${place || '?'}${time ? ` (${time})` : ''}`
  const route = departurePlace || arrivalPlace || departureTime || arrivalTime ? `${end(departurePlace, departureTime)} → ${end(arrivalPlace, arrivalTime)}` : 'Billet'
  return props.showDate && dayDate ? `${shortDate(dayDate)} · ${route}` : route
})

const filesLabel = (count: number) => (count === 1 ? '1 billet joint' : `${count} billets joints`)
</script>

<style scoped>
.tp-entry {
  display: flex;
  gap: 8px;
  break-inside: avoid;
}

.tp-entry__icon {
  flex-shrink: 0;
  display: grid;
  place-items: center;
  width: 22px;
  height: 22px;
  margin-top: 1px;
  border-radius: 50%;
}

.tp-entry__body {
  min-width: 0;
}

.tp-entry__title {
  margin: 0;
  font-weight: 700;
}

.tp-entry__tag {
  margin-left: 4px;
  padding: 0 6px;
  border-radius: var(--pm-radius-pill);
  background: rgb(var(--v-theme-pmPaper));
  color: rgb(var(--v-theme-pmSlate));
  font-size: var(--pm-text-2xs);
  font-weight: 600;
  vertical-align: 1px;
}

.tp-entry__line {
  margin: 1px 0 0;
  font-size: var(--pm-text-xs);
  color: rgb(var(--v-theme-pmSlate));
}

.tp-entry__note {
  white-space: pre-line;
  color: rgb(var(--v-theme-pmInk));
}

.tp-entry__clock {
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
</style>
