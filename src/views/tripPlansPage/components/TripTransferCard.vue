<template>
  <div class="trip-transfer">
    <!-- Trajet entre deux étapes (élément « transfer ») : un billet complet — transport, départ et
         arrivée avec horaires, date, prix par personne ou total (voiture : carburant + péages),
         qui vient, fichier du billet. -->
    <v-icon v-if="canEdit" :icon="mdiDrag" size="18" class="trip-item-drag-handle trip-transfer__handle" />
    <div class="trip-transfer__body">
      <span class="trip-transfer__label">Trajet</span>
      <TripTicketRow
        v-if="ticket"
        :ticket="ticket"
        :participants="participants"
        :can-edit="canEdit"
        with-date
        hide-drag-handle
        :plan-start-date="planStartDate"
        :plan-end-date="planEndDate"
        @update="(data) => emit('update-ticket', ticket!.id, data)"
        @remove="emit('remove-item')"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import type { ITripItem, ITripParticipant } from '@/views/tripPlansPage/interfaces/ITripPlan'
import { mdiDrag } from '@mdi/js'
import { computed } from 'vue'
import TripTicketRow from './TripTicketRow.vue'

const props = defineProps<{
  item: ITripItem
  participants: ITripParticipant[]
  canEdit: boolean
  planStartDate?: string
  planEndDate?: string
}>()

const emit = defineEmits<{
  'update-ticket': [ticketId: number, data: Record<string, unknown>]
  'remove-item': []
}>()

const ticket = computed(() => props.item.tickets[0])
</script>

<style scoped>
.trip-transfer {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  padding: 10px 12px;
  border-radius: var(--pm-radius-lg);
  border: 1px dashed rgba(var(--v-theme-primary), var(--pm-alpha-50));
  background: rgba(var(--v-theme-primary), var(--pm-alpha-4));
}

.trip-transfer__handle {
  margin-top: 4px;
  cursor: grab;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-50));
}

.trip-transfer__body {
  flex: 1;
  min-width: 0;
}

.trip-transfer__label {
  display: block;
  margin-bottom: 2px;
  font-size: var(--pm-text-2xs);
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: rgb(var(--v-theme-primaryText));
}

/* Le billet prend toute la carte (pas de second fond). */
.trip-transfer__body :deep(.trip-ticket-row) {
  padding: 0;
  background: none;
}
</style>
