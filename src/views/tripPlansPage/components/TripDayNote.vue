<template>
  <div class="day-note">
    <!-- Note d'une journée (à un moment, ou « À caler ») : texte libre, modifiable / supprimable.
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
      <div class="day-note__actions">
        <BaseBtnPrimary text="Annuler" variant="text" size="small" @click="cancel" />
        <BaseBtnPrimary :text="note ? 'Valider' : 'Ajouter'" size="small" :loading="isSaving" :disabled="!draft.trim()" @click="save" />
      </div>
    </template>
    <template v-else-if="note">
      <v-icon :icon="mdiNoteTextOutline" size="15" class="day-note__icon" />
      <p class="day-note__text">{{ note.text }}</p>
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
import type { ITripDayNote, ITripTimeOfDay } from '@/views/tripPlansPage/interfaces/ITripPlan'
import { TRIP_DAY_NOTES_KEY } from '@/views/tripPlansPage/tripPlaceDrag'
import { mdiNoteTextOutline, mdiPencilOutline, mdiTrashCanOutline } from '@mdi/js'
import { inject, ref } from 'vue'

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
const isSaving = ref(false)

const startEdit = () => {
  draft.value = props.note?.text ?? ''
  editing.value = true
}

const cancel = () => {
  editing.value = false
  emit('done')
}

const save = async () => {
  const text = draft.value.trim()
  if (!text || !actions) return
  isSaving.value = true
  try {
    if (props.note) await actions.update(props.note.id, { text })
    else if (props.itemId && props.dayDate) await actions.add(props.itemId, props.dayDate, props.timeOfDay ?? null, text)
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
  flex-wrap: wrap;
  gap: 6px;
  padding: 7px 8px 7px 10px;
  border-radius: 10px;
  border-left: 3px solid #e2b23c;
  background: rgba(226, 178, 60, 0.12);
}

.day-note:has(.day-note__actions) {
  display: block;
  border-left-width: 3px;
}

.day-note__icon {
  margin-top: 1px;
  color: #b98a17;
}

.day-note__text {
  flex: 1;
  min-width: 0;
  margin: 0;
  font-size: 0.8rem;
  line-height: 1.4;
  white-space: pre-line;
  overflow-wrap: anywhere;
}

.day-note__btn {
  display: grid;
  place-items: center;
  width: 22px;
  height: 22px;
  border: none;
  border-radius: 50%;
  background: none;
  color: rgba(var(--v-theme-on-surface), 0.55);
  cursor: pointer;
}

.day-note__btn:hover {
  color: rgb(var(--v-theme-primary));
  background: rgba(var(--v-theme-primary), 0.08);
}

.day-note__btn--danger:hover {
  color: rgb(var(--v-theme-error));
  background: rgba(var(--v-theme-error), 0.08);
}

.day-note__actions {
  display: flex;
  justify-content: flex-end;
  gap: 6px;
  margin-top: 6px;
}
</style>
