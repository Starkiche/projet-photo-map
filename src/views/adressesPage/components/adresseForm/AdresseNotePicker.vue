<template>
  <!-- Note sur 10 : une pastille par valeur, colorée comme sur la fiche de l'adresse (vert ≥ 8,
       orange ≥ 5, rouge en dessous). Un nouvel appui sur la note choisie la retire. -->
  <div class="note-picker">
    <div class="note-picker__head">
      <v-icon :icon="icon" size="18" class="note-picker__icon" />
      <span class="note-picker__label">{{ label }}</span>
      <span class="note-picker__value" :class="model !== undefined && `text-${noteColor(model)}`">
        {{ model !== undefined ? `${model}/10` : 'Pas de note' }}
      </span>
    </div>
    <div class="note-picker__scale" role="radiogroup" :aria-label="label">
      <button
        v-for="value in 11"
        :key="value"
        type="button"
        role="radio"
        class="note-picker__dot"
        :class="dotClass(value - 1)"
        :aria-checked="model === value - 1"
        :disabled="disabled"
        @click="model = model === value - 1 ? undefined : value - 1"
      >
        {{ value - 1 }}
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
defineProps<{ label: string; icon: string; disabled?: boolean }>()

const model = defineModel<number | undefined>()

const noteColor = (note: number) => (note >= 8 ? 'success' : note >= 5 ? 'warning' : 'error')

// Les pastilles jusqu'à la note choisie se remplissent, la note elle-même ressort.
const dotClass = (value: number) => {
  if (model.value === undefined || value > model.value) return ''
  return [
    'note-picker__dot--filled',
    `note-picker__dot--${noteColor(model.value)}`,
    value === model.value && 'note-picker__dot--current'
  ]
}
</script>

<style scoped>
.note-picker__head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}

.note-picker__icon {
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

.note-picker__label {
  flex: 1;
  font-size: var(--pm-text-md);
  font-weight: 600;
}

.note-picker__value {
  font-size: var(--pm-text-md);
  font-weight: 800;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-50));
}

.note-picker__scale {
  display: flex;
  gap: 4px;
}

.note-picker__dot {
  flex: 1;
  min-width: 0;
  height: 32px;
  padding: 0;
  white-space: nowrap;
  border: none;
  border-radius: var(--pm-radius-sm);
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-75));
  font-size: var(--pm-text-sm);
  font-weight: 700;
  cursor: pointer;
  transition:
    background 0.15s ease,
    color 0.15s ease,
    transform 0.15s ease;
}

.note-picker__dot:not(.note-picker__dot--filled):hover:not(:disabled) {
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-12));
}

.note-picker__dot:disabled {
  cursor: not-allowed;
  opacity: var(--pm-alpha-50);
}

.note-picker__dot--success {
  background: rgba(var(--v-theme-success), var(--pm-alpha-18));
  color: rgb(var(--v-theme-success));
}

.note-picker__dot--warning {
  background: rgba(var(--v-theme-warning), var(--pm-alpha-18));
  color: rgb(var(--v-theme-warning));
}

.note-picker__dot--error {
  background: rgba(var(--v-theme-error), var(--pm-alpha-18));
  color: rgb(var(--v-theme-error));
}

.note-picker__dot--current.note-picker__dot--success {
  background: rgb(var(--v-theme-success));
}

.note-picker__dot--current.note-picker__dot--warning {
  background: rgb(var(--v-theme-warning));
}

.note-picker__dot--current.note-picker__dot--error {
  background: rgb(var(--v-theme-error));
}

.note-picker__dot--current {
  color: rgb(var(--v-theme-pmWhite));
  transform: scale(1.08);
}

.note-picker__dot--filled:hover:not(:disabled) {
  filter: brightness(0.95);
}
</style>
