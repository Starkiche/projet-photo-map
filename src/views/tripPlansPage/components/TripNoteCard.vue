<template>
  <div class="trip-note-card">
    <v-icon v-if="canEdit && !isEditing" :icon="mdiDrag" class="trip-item-drag-handle" size="18" />
    <v-icon :icon="transportIcon" color="primaryText" size="20" />
    <div class="trip-note-card__body">
      <template v-if="!isEditing">
        <BaseTypography :text="item.noteText || ''" :variant="ITypographyVariant.body2" class="trip-note-card__text-readonly" />
        <BaseTypography
          v-if="item.amount"
          :text="`Coût : ${item.amount} ${item.currency}`"
          :variant="ITypographyVariant.caption"
          class="text-medium-emphasis mt-1"
        />
      </template>

      <template v-else>
        <BaseInputTextarea
          v-model="draftNoteText"
          label="Note"
          placeholder="Note libre (ex: réserver le train Trenitalia le 8 octobre)"
          persistent-placeholder
          :max-length="NOTE_MAX_LENGTH"
          :max-lines="NOTE_MAX_LINES"
        />
        <div class="d-flex align-center ga-2 mt-2 flex-wrap">
          <v-select v-model="draftTransportType" :items="transportOptions" density="compact" hide-details label="Type" style="max-width: 140px" />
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
            placeholder="Pour tout le monde"
            style="max-width: 220px"
          />
        </div>
        <div class="d-flex ga-2 mt-2">
          <PmBtn variant="outline" size="sm" text="Annuler" @click="onCancel" />
          <PmBtn size="sm" text="Valider" @click="onValidate" />
        </div>
      </template>
    </div>
    <template v-if="canEdit && !isEditing">
      <PmIconBtn :icon="mdiPencil" label="Modifier" size="sm" @click="onStartEdit" />
      <PmIconBtn :icon="mdiClose" label="Fermer" size="sm" @click="emit('remove-item')" />
    </template>
  </div>
</template>

<script setup lang="ts">
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import BaseInputTextarea from '@/components/ui-kit/form/BaseInputTextarea.vue'
import BaseInputTextFields from '@/components/ui-kit/form/BaseInputTextFields.vue'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { TRIP_CURRENCY_OPTIONS, type ITripItem, type ITripParticipant, type ITripTransportType } from '@/views/tripPlansPage/interfaces/ITripPlan'
import { TRANSPORT_OPTIONS, getTransportIcon } from '@/views/tripPlansPage/tripTransportConfig'
import { mdiClose, mdiDrag, mdiPencil } from '@mdi/js'
import { computed, ref, watch } from 'vue'

const NOTE_MAX_LENGTH = 150
const NOTE_MAX_LINES = 3

const props = defineProps<{ item: ITripItem; participants: ITripParticipant[]; canEdit: boolean }>()
const emit = defineEmits<{
  'update-item': [data: Record<string, unknown>]
  'remove-item': []
}>()

const transportOptions = [{ title: 'Note libre', value: '' }, ...TRANSPORT_OPTIONS]

const isEditing = ref(false)
const draftNoteText = ref(props.item.noteText ?? '')
const draftTransportType = ref<ITripTransportType | ''>(props.item.transportType ?? '')
const draftAmount = ref<number | null>(props.item.amount ?? null)
const draftCurrency = ref(props.item.currency)
const draftPayerIds = ref<number[]>(props.item.payerParticipantIds ?? [])

const transportIcon = computed(() => getTransportIcon(props.item.transportType))

watch(
  () => props.item,
  (item) => {
    if (isEditing.value) return
    draftNoteText.value = item.noteText ?? ''
    draftTransportType.value = item.transportType ?? ''
    draftAmount.value = item.amount ?? null
    draftCurrency.value = item.currency
    draftPayerIds.value = item.payerParticipantIds ?? []
  }
)

const onStartEdit = () => {
  draftNoteText.value = props.item.noteText ?? ''
  draftTransportType.value = props.item.transportType ?? ''
  draftAmount.value = props.item.amount ?? null
  draftCurrency.value = props.item.currency
  draftPayerIds.value = props.item.payerParticipantIds ?? []
  isEditing.value = true
}

const onCancel = () => {
  isEditing.value = false
}

const onValidate = () => {
  emit('update-item', {
    noteText: draftNoteText.value,
    transportType: draftTransportType.value || null,
    amount: draftAmount.value !== null ? Math.max(0, draftAmount.value) : null,
    currency: draftCurrency.value,
    payerParticipantIds: draftPayerIds.value
  })
  isEditing.value = false
}
</script>

<style scoped>
.trip-note-card {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 14px 16px;
  border-radius: var(--pm-radius-md);
  background: rgba(var(--v-theme-primary), var(--pm-alpha-8));
  border-left: 3px solid rgb(var(--v-theme-primary));
}

.trip-note-card__body {
  flex: 1 1 auto;
  min-width: 0;
}

.trip-item-drag-handle {
  cursor: grab;
  margin-top: 2px;
}

/* Filet de sécurité pour une note plus ancienne, enregistrée avant la limite de caractères
   (NOTE_MAX_LENGTH) introduite avec le mode édition ci-dessus. */
.trip-note-card__text-readonly {
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
</style>
