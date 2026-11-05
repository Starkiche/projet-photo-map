<template>
  <div class="day-note" :class="{ 'day-note--editing': editing }">
    <!-- Note d'une journée (à un moment, ou « À caler ») : texte libre, horaire et prix facultatifs,
         glissable parmi les adresses et billets du jour (poignée), modifiable / supprimable.
         Sans `note` : formulaire d'ajout (événement `done` à la fin). -->
    <template v-if="editing">
      <BaseInputTextarea
        v-model="draft"
        label="Note"
        placeholder="Réserver la table, prévoir des espèces…"
        persistent-placeholder
        :max-length="MAX_LENGTH"
        :max-lines="5"
        autofocus
      />
      <!-- Horaire (facultatif) : une heure de début range la note dans le bon moment. -->
      <div class="day-note__grid">
        <TripTimeSelect v-model="draftStart" label="Début" density="compact" hide-details />
        <TripTimeSelect v-model="draftEnd" label="Fin" density="compact" hide-details />
      </div>
      <p v-if="timeError" class="day-note__error">{{ timeError }}</p>
      <!-- Prix (facultatif) : partagé entre tous les participants, ou par personne. -->
      <div class="day-note__price-row">
        <BaseInputTextFields v-model.number="draftAmount" type="number" min="0" label="Prix" density="compact" hide-details style="max-width: 120px" />
        <v-select v-model="draftCurrency" :items="TRIP_CURRENCY_OPTIONS" density="compact" hide-details style="max-width: 90px" />
        <div class="day-note__mode">
          <button type="button" class="day-note__mode-btn" :class="{ 'day-note__mode-btn--active': draftPriceMode === 'total' }" @click="draftPriceMode = 'total'">
            Total
          </button>
          <button
            type="button"
            class="day-note__mode-btn"
            :class="{ 'day-note__mode-btn--active': draftPriceMode === 'per_person' }"
            @click="draftPriceMode = 'per_person'"
          >
            Par personne
          </button>
        </div>
      </div>
      <div class="day-note__actions">
        <BaseBtnPrimary text="Annuler" variant="text" size="small" @click="cancel" />
        <BaseBtnPrimary :text="note ? 'Valider' : 'Ajouter'" size="small" :loading="isSaving" :disabled="!draft.trim() || !!timeError" @click="save" />
      </div>
    </template>
    <template v-else-if="note">
      <v-icon v-if="canEdit" :icon="mdiDrag" size="17" class="trip-note-drag-handle" />
      <v-icon v-else :icon="mdiNoteTextOutline" size="15" class="day-note__icon" />
      <div class="day-note__body">
        <p class="day-note__text">{{ note.text }}</p>
        <div v-if="clockLabel || note.amount" class="day-note__meta">
          <span v-if="clockLabel" class="day-note__chip">
            <v-icon :icon="mdiClockOutline" size="12" />
            {{ clockLabel }}
          </span>
          <span v-if="note.amount" class="day-note__chip">
            <v-icon :icon="mdiCashMultiple" size="12" />
            {{ note.amount }} {{ currencySymbol(note.currency) }}{{ note.priceMode === 'per_person' ? ' / pers.' : '' }}
          </span>
        </div>
      </div>
      <template v-if="canEdit">
        <button type="button" class="day-note__btn" aria-label="Modifier la note" title="Modifier" @click="startEdit">
          <v-icon :icon="mdiPencilOutline" size="14" />
        </button>
        <button type="button" class="day-note__btn day-note__btn--danger" aria-label="Supprimer la note" title="Supprimer" @click="actions?.remove(note.id)">
          <v-icon :icon="mdiTrashCanOutline" size="14" />
        </button>
      </template>
    </template>
  </div>
</template>

<script setup lang="ts">
import BaseInputTextarea from '@/components/ui-kit/form/BaseInputTextarea.vue'
import BaseInputTextFields from '@/components/ui-kit/form/BaseInputTextFields.vue'
import { TRIP_CURRENCY_OPTIONS, type ITripDayNote, type ITripPriceMode, type ITripTimeOfDay } from '@/views/tripPlansPage/interfaces/ITripPlan'
import { TRIP_DAY_NOTES_KEY } from '@/views/tripPlansPage/tripPlaceDrag'
import { currencySymbol } from '@/views/tripPlansPage/tripPrice'
import { clockPlusOneHour, formatClockRange, timeOfDayFromClock } from '@/views/tripPlansPage/tripTimeOfDay'
import { mdiCashMultiple, mdiClockOutline, mdiDrag, mdiNoteTextOutline, mdiPencilOutline, mdiTrashCanOutline } from '@mdi/js'
import { computed, inject, ref, watch } from 'vue'
import TripTimeSelect from './TripTimeSelect.vue'

const MAX_LENGTH = 500

const props = defineProps<{
  // Note existante, ou rien pour en ajouter une (`itemId`, `dayDate`, `timeOfDay`).
  note?: ITripDayNote
  canEdit: boolean
  itemId?: number
  dayDate?: string
  timeOfDay?: ITripTimeOfDay | null
}>()
const emit = defineEmits<{ done: [] }>()

const actions = inject(TRIP_DAY_NOTES_KEY, null)
const editing = ref(!props.note)
const draft = ref(props.note?.text ?? '')
const draftStart = ref(props.note?.startTime ?? '')
const draftEnd = ref(props.note?.endTime ?? '')

// Heure de début choisie sans heure de fin : fin proposée à début + 1 h (modifiable ensuite).
watch(draftStart, (start) => {
  if (start && !draftEnd.value) draftEnd.value = clockPlusOneHour(start) ?? ''
})
const draftAmount = ref<number | null>(props.note?.amount ?? null)
const draftCurrency = ref(props.note?.currency ?? 'EUR')
const draftPriceMode = ref<ITripPriceMode>(props.note?.amount ? props.note.priceMode : 'total')
const isSaving = ref(false)

const clockLabel = computed(() => formatClockRange(props.note?.startTime, props.note?.endTime))
// « HH:MM » se comparent comme des chaînes.
const timeError = computed(() => (draftStart.value && draftEnd.value && draftEnd.value <= draftStart.value ? 'La fin doit être après le début.' : ''))

const startEdit = () => {
  draft.value = props.note?.text ?? ''
  draftStart.value = props.note?.startTime ?? ''
  draftEnd.value = props.note?.endTime ?? ''
  draftAmount.value = props.note?.amount ?? null
  draftCurrency.value = props.note?.currency ?? 'EUR'
  draftPriceMode.value = props.note?.amount ? props.note.priceMode : 'total'
  editing.value = true
}

const cancel = () => {
  editing.value = false
  emit('done')
}

const save = async () => {
  const text = draft.value.trim()
  if (!text || !actions || timeError.value) return
  const amount = draftAmount.value !== null && draftAmount.value !== ('' as unknown) ? Math.max(0, Number(draftAmount.value)) || null : null
  const data = {
    text,
    startTime: draftStart.value || null,
    endTime: draftEnd.value || null,
    amount,
    currency: draftCurrency.value,
    priceMode: draftPriceMode.value
  }
  // Une heure de début range la note dans le moment correspondant.
  const timeOfDay = draftStart.value ? timeOfDayFromClock(draftStart.value) : undefined
  isSaving.value = true
  try {
    if (props.note) await actions.update(props.note.id, { ...data, ...(timeOfDay ? { timeOfDay } : {}) })
    else if (props.itemId && props.dayDate) await actions.add(props.itemId, props.dayDate, timeOfDay ?? props.timeOfDay ?? null, data)
    editing.value = false
    emit('done')
  } finally {
    isSaving.value = false
  }
}
</script>

<style scoped>
.day-note {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  padding: 7px 8px 7px 8px;
  border-radius: var(--pm-radius-md);
  border-left: 3px solid rgb(var(--v-theme-pmGold));
  background: rgba(var(--v-theme-pmGold), var(--pm-alpha-12));
}

.day-note--editing {
  display: block;
  padding: 10px;
}

.day-note__icon {
  margin-top: 1px;
  color: rgb(var(--v-theme-pmOchre));
}

.trip-note-drag-handle {
  flex-shrink: 0;
  margin-top: 1px;
  cursor: grab;
  color: rgb(var(--v-theme-pmOchre));
}

.day-note__body {
  flex: 1;
  min-width: 0;
}

.day-note__text {
  margin: 0;
  font-size: var(--pm-text-sm);
  line-height: 1.4;
  white-space: pre-line;
  overflow-wrap: anywhere;
}

.day-note__meta {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: 4px;
}

.day-note__chip {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 1px 7px;
  border-radius: var(--pm-radius-pill);
  background: rgba(var(--v-theme-pmOchre), var(--pm-alpha-18));
  color: rgb(var(--v-theme-pmOchre));
  font-size: var(--pm-text-2xs);
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.day-note__grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  margin-top: 8px;
}

.day-note__price-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 8px;
}

.day-note__mode {
  display: inline-flex;
  gap: 2px;
  padding: 3px;
  border-radius: var(--pm-radius-pill);
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
}

.day-note__mode-btn {
  padding: 4px 10px;
  border: none;
  border-radius: var(--pm-radius-pill);
  background: none;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-75));
  font-size: var(--pm-text-xs);
  font-weight: 700;
  cursor: pointer;
}

.day-note__mode-btn--active {
  background: rgb(var(--v-theme-surface));
  color: rgb(var(--v-theme-primary));
  box-shadow: var(--pm-shadow-sm);
}

.day-note__error {
  margin: 6px 0 0;
  font-size: var(--pm-text-xs);
  color: rgb(var(--v-theme-error));
}

.day-note__btn {
  display: grid;
  flex-shrink: 0;
  place-items: center;
  width: 22px;
  height: 22px;
  border: none;
  border-radius: 50%;
  background: none;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
  cursor: pointer;
}

.day-note__btn:hover {
  color: rgb(var(--v-theme-primary));
  background: rgba(var(--v-theme-primary), var(--pm-alpha-8));
}

.day-note__btn--danger:hover {
  color: rgb(var(--v-theme-error));
  background: rgba(var(--v-theme-error), var(--pm-alpha-8));
}

.day-note__actions {
  display: flex;
  justify-content: flex-end;
  gap: 6px;
  margin-top: 8px;
}
</style>
