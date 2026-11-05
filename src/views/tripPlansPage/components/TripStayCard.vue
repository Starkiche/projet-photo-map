<template>
  <div class="trip-stay" :class="{ 'trip-stay--continued': !isFirstNight }">
    <!-- Hébergement d'une nuit (bas d'une journée). 1re nuit : tout le détail ; nuits suivantes :
         rappel « nuit 2/3 ». -->
    <span class="trip-stay__icon"><v-icon :icon="mdiBedOutline" size="18" /></span>
    <div class="trip-stay__body">
      <div class="trip-stay__head">
        <span class="trip-stay__title">{{ stay.title }}</span>
        <span class="trip-stay__nights">{{ nightsLabel }}</span>
      </div>
      <template v-if="isFirstNight">
        <p class="trip-stay__meta">
          {{ datesLabel }}
          <template v-if="stay.checkInTime"> · arrivée {{ stay.checkInTime }}</template>
          <template v-if="stay.checkOutTime"> · départ {{ stay.checkOutTime }}</template>
        </p>
        <p v-if="stay.amount" class="trip-stay__price">
          <v-icon :icon="mdiCashMultiple" size="14" />
          {{ formatTripPrice(stay.amount, stay.currency, stay.priceMode, stay.payerParticipantIds, participants) }}
        </p>
        <p v-if="stay.noteText" class="trip-stay__note">{{ stay.noteText }}</p>
        <a v-if="stay.link" :href="stay.link" target="_blank" rel="noopener" class="trip-stay__link">
          <v-icon :icon="mdiOpenInNew" size="14" />
          Voir la réservation
        </a>
        <!-- Réservation jointe (PDF, photo). -->
        <TripFileChips v-if="stay.files.length || canEdit" kind="stay" :owner-id="stay.id" :files="stay.files" :participants="participants" :can-edit="canEdit">
          <TripFileAttach v-if="canEdit" kind="stay" :owner-id="stay.id" :files-count="stay.files.length" :participants="participants" label="Joindre la réservation" />
        </TripFileChips>
        <!-- Qui dort là. -->
        <TripParticipants
          kind="stay"
          :id="stay.id"
          :participant-ids="stay.payerParticipantIds"
          :participants="participants"
          :can-edit="canEdit"
          :empty-label="stay.priceMode === 'total' ? 'Tout le monde' : undefined"
          join-label="J'y dors"
        />
      </template>
    </div>
    <div v-if="canEdit" class="trip-stay__actions">
      <button type="button" class="trip-stay__btn" aria-label="Modifier l'hébergement" title="Modifier" @click="actions?.edit(stay.tripItemId, stay.checkInDate, stay)">
        <v-icon :icon="mdiPencilOutline" size="15" />
      </button>
      <button
        v-if="isFirstNight"
        type="button"
        class="trip-stay__btn trip-stay__btn--danger"
        aria-label="Supprimer l'hébergement"
        title="Supprimer"
        @click="actions?.remove(stay.id)"
      >
        <v-icon :icon="mdiTrashCanOutline" size="15" />
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { ITripParticipant, ITripStay } from '@/views/tripPlansPage/interfaces/ITripPlan'
import { parseDashDate } from '@/views/tripPlansPage/tripDays'
import { TRIP_STAYS_KEY } from '@/views/tripPlansPage/tripPlaceDrag'
import { formatTripPrice } from '@/views/tripPlansPage/tripPrice'
import { mdiBedOutline, mdiCashMultiple, mdiOpenInNew, mdiPencilOutline, mdiTrashCanOutline } from '@mdi/js'
import { computed, inject } from 'vue'
import TripFileAttach from './TripFileAttach.vue'
import TripFileChips from './TripFileChips.vue'
import TripParticipants from './TripParticipants.vue'

const props = defineProps<{ stay: ITripStay; nightDate: string; participants: ITripParticipant[]; canEdit: boolean }>()
const actions = inject(TRIP_STAYS_KEY, null)

const toDate = (iso: string) => parseDashDate(iso.split('-').reverse().join('/'))
const dayDiff = (a: string, b: string) => Math.round(((toDate(b)?.getTime() ?? 0) - (toDate(a)?.getTime() ?? 0)) / 86400000)

const totalNights = computed(() => Math.max(1, dayDiff(props.stay.checkInDate, props.stay.checkOutDate)))
const nightIndex = computed(() => dayDiff(props.stay.checkInDate, props.nightDate) + 1)
const isFirstNight = computed(() => nightIndex.value === 1)
const nightsLabel = computed(() =>
  totalNights.value === 1 ? '1 nuit' : isFirstNight.value ? `${totalNights.value} nuits` : `nuit ${nightIndex.value}/${totalNights.value}`
)
const short = (iso: string) => toDate(iso)?.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) ?? iso
const datesLabel = computed(() => `Du ${short(props.stay.checkInDate)} au ${short(props.stay.checkOutDate)}`)
</script>

<style scoped>
.trip-stay {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 10px 12px;
  border-radius: var(--pm-radius-md);
  background: rgba(var(--v-theme-pmIndigo), var(--pm-alpha-8));
  border: 1px solid rgba(var(--v-theme-pmIndigo), var(--pm-alpha-18));
}

.trip-stay--continued {
  padding: 6px 12px;
  align-items: center;
  opacity: var(--pm-alpha-90);
}

.trip-stay__icon {
  flex-shrink: 0;
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border-radius: 50%;
  color: rgb(var(--v-theme-pmWhite));
  background: rgb(var(--v-theme-pmIndigo));
}

.trip-stay--continued .trip-stay__icon {
  width: 24px;
  height: 24px;
}

.trip-stay__body {
  flex: 1;
  min-width: 0;
}

.trip-stay__head {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 4px 8px;
}

.trip-stay__title {
  font-size: var(--pm-text-md);
  font-weight: 800;
}

.trip-stay__nights {
  font-size: var(--pm-text-xs);
  font-weight: 700;
  color: rgb(var(--v-theme-pmIndigo));
}

.trip-stay__meta,
.trip-stay__price,
.trip-stay__note {
  margin: 4px 0 0;
  font-size: var(--pm-text-xs);
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-75));
}

.trip-stay__price {
  display: flex;
  align-items: center;
  gap: 4px;
  font-weight: 600;
}

.trip-stay__note {
  white-space: pre-line;
}

.trip-stay__link {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-top: 4px;
  font-size: var(--pm-text-xs);
  font-weight: 700;
  color: rgb(var(--v-theme-primary));
}

.trip-stay__actions {
  display: flex;
  gap: 2px;
}

.trip-stay__btn {
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  border: none;
  border-radius: 50%;
  background: none;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
  cursor: pointer;
}

.trip-stay__btn:hover {
  color: rgb(var(--v-theme-primary));
  background: rgba(var(--v-theme-primary), var(--pm-alpha-8));
}

.trip-stay__btn--danger:hover {
  color: rgb(var(--v-theme-error));
  background: rgba(var(--v-theme-error), var(--pm-alpha-8));
}
</style>
