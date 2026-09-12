<template>
  <div class="trip-ticket-row">
    <v-icon v-if="canEdit && !isEditing" :icon="mdiDrag" size="18" class="trip-ticket-drag-handle" />
    <v-icon :icon="transportIcon" size="18" color="primary" />
    <div class="trip-ticket-row__body">
      <template v-if="!isEditing">
        <div class="d-flex align-center flex-wrap ga-1">
          <BaseTypography
            :text="`${ticket.departurePlace || '?'} ${ticket.departureTime ? `(${ticket.departureTime})` : ''} → ${ticket.arrivalPlace || '?'} ${ticket.arrivalTime ? `(${ticket.arrivalTime})` : ''}`"
            :variant="ITypographyVariant.body2"
            class="font-weight-semiBold"
          />
        </div>
        <BaseTypography
          v-if="ticket.noteText"
          :text="ticket.noteText"
          :variant="ITypographyVariant.caption"
          class="text-medium-emphasis mt-1 trip-ticket-row__note-readonly"
        />
        <BaseTypography
          v-if="ticket.amount"
          :text="`Coût : ${ticket.amount} ${ticket.currency} — payé par ${payerSummary}`"
          :variant="ITypographyVariant.caption"
          class="text-medium-emphasis mt-1"
        />
      </template>

      <template v-else>
        <div class="d-flex align-center ga-2 mb-2 flex-wrap">
          <v-select v-model="draftTransportType" :items="TRANSPORT_OPTIONS" density="compact" hide-details label="Type" style="max-width: 130px" />
        </div>
        <div class="d-flex align-center ga-2 mb-2 flex-wrap">
          <BaseInputTextFields v-model="draftDeparturePlace" label="Départ (lieu)" density="compact" hide-details style="max-width: 180px" />
          <BaseInputTextFields v-model="draftDepartureTime" type="time" label="Heure de départ" density="compact" hide-details style="max-width: 140px" />
        </div>
        <div class="d-flex align-center ga-2 mb-2 flex-wrap">
          <BaseInputTextFields v-model="draftArrivalPlace" label="Arrivée (lieu)" density="compact" hide-details style="max-width: 180px" />
          <BaseInputTextFields v-model="draftArrivalTime" type="time" label="Heure d'arrivée" density="compact" hide-details style="max-width: 140px" />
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
        <div class="d-flex align-center ga-2 mb-2 flex-wrap">
          <BaseInputTextFields
            v-model.number="draftAmount"
            type="number"
            min="0"
            label="Coût"
            density="compact"
            hide-details
            style="max-width: 110px"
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
        <div class="d-flex ga-2">
          <BaseBtnPrimary text="Annuler" variant="outlined" size="small" @click="onCancel" />
          <BaseBtnPrimary text="Valider" size="small" @click="onValidate" />
        </div>
      </template>
    </div>
    <template v-if="canEdit && !isEditing">
      <v-btn :icon="mdiPencil" size="x-small" variant="text" @click="onStartEdit" />
      <v-btn :icon="mdiClose" size="x-small" variant="text" @click="emit('remove')" />
    </template>
  </div>
</template>

<script setup lang="ts">
import BaseInputTextarea from '@/components/ui-kit/form/BaseInputTextarea.vue'
import BaseInputTextFields from '@/components/ui-kit/form/BaseInputTextFields.vue'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { TRANSPORT_OPTIONS, getTransportIcon } from '@/views/tripPlansPage/tripTransportConfig'
import { TRIP_CURRENCY_OPTIONS, type ITripParticipant, type ITripTicket, type ITripTransportType } from '@/views/tripPlansPage/interfaces/ITripPlan'
import { mdiClose, mdiDrag, mdiPencil } from '@mdi/js'
import { computed, ref, watch } from 'vue'

const NOTE_MAX_LENGTH = 150
const NOTE_MAX_LINES = 3

const props = defineProps<{ ticket: ITripTicket; participants: ITripParticipant[]; canEdit: boolean }>()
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
const draftPayerIds = ref<number[]>(props.ticket.payerParticipantIds ?? [])

const transportIcon = computed(() => getTransportIcon(props.ticket.transportType))

const payerSummary = computed(() => {
  if (!props.ticket.payerParticipantIds?.length) return 'tout le monde'
  const names = props.participants.filter((p) => props.ticket.payerParticipantIds?.includes(p.id)).map((p) => p.displayName)
  return names.join(', ')
})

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
    draftPayerIds.value = t.payerParticipantIds ?? []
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
    amount: draftAmount.value !== null ? Math.max(0, draftAmount.value) : null,
    currency: draftCurrency.value,
    payerParticipantIds: draftPayerIds.value
  })
  isEditing.value = false
}
</script>

<style scoped>
.trip-ticket-row {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 8px;
  border-radius: 8px;
  background: rgba(var(--v-theme-primary), 0.05);
}

.trip-ticket-row__body {
  flex: 1 1 auto;
  min-width: 0;
}

.trip-ticket-drag-handle {
  cursor: grab;
  margin-top: 2px;
}

.trip-ticket-row__note-readonly {
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
</style>
