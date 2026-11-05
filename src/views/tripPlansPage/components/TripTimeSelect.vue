<template>
  <!-- Heure « hh:mm » : comme le sélecteur natif (heures à gauche, minutes à droite), mais minutes de
       5 en 5. -->
  <v-menu v-model="isOpen" :close-on-content-click="false" location="bottom start" min-width="0" offset="4">
    <template #activator="{ props: menuProps }">
      <v-text-field
        v-bind="menuProps"
        :model-value="modelValue || ''"
        :label="label"
        :prepend-inner-icon="mdiClockOutline"
        :density="density"
        :hide-details="hideDetails"
        placeholder="--:--"
        readonly
        class="time-select__field"
        clearable
        @click:clear="emit('update:modelValue', '')"
      />
    </template>
    <div class="time-select">
      <div ref="hoursCol" class="time-select__col">
        <button
          v-for="h in HOURS"
          :key="h"
          type="button"
          class="time-select__cell"
          :class="{ 'time-select__cell--active': h === hour }"
          @click="pickHour(h)"
        >
          {{ h }}
        </button>
      </div>
      <div class="time-select__sep" />
      <div ref="minutesCol" class="time-select__col">
        <button
          v-for="m in minutes"
          :key="m"
          type="button"
          class="time-select__cell"
          :class="{ 'time-select__cell--active': m === minute }"
          @click="pickMinute(m)"
        >
          {{ m }}
        </button>
      </div>
    </div>
  </v-menu>
</template>

<script setup lang="ts">
import { mdiClockOutline } from '@mdi/js'
import { computed, nextTick, ref, watch } from 'vue'

const props = defineProps<{ modelValue?: string; label?: string; density?: 'default' | 'comfortable' | 'compact'; hideDetails?: boolean }>()
const emit = defineEmits<{ 'update:modelValue': [value: string] }>()

const pad = (n: number) => String(n).padStart(2, '0')
const HOURS = Array.from({ length: 24 }, (_, i) => pad(i))
const STEP_MINUTES = 5
const STEPS = Array.from({ length: 60 / STEP_MINUTES }, (_, i) => pad(i * STEP_MINUTES))

const isOpen = ref(false)
const hoursCol = ref<HTMLElement | null>(null)
const minutesCol = ref<HTMLElement | null>(null)

const hour = computed(() => props.modelValue?.split(':')[0])
const minute = computed(() => props.modelValue?.split(':')[1])
// Une heure déjà saisie à la minute près garde sa minute dans la liste.
const minutes = computed(() => (minute.value && !STEPS.includes(minute.value) ? [...STEPS, minute.value].sort() : STEPS))

const pickHour = (h: string) => emit('update:modelValue', `${h}:${minute.value ?? '00'}`)
const pickMinute = (m: string) => {
  emit('update:modelValue', `${hour.value ?? '12'}:${m}`)
  isOpen.value = false
}

// À l'ouverture, l'heure et la minute choisies sont visibles.
watch(isOpen, async (open) => {
  if (!open) return
  await nextTick()
  for (const col of [hoursCol.value, minutesCol.value]) {
    const active = col?.querySelector<HTMLElement>('.time-select__cell--active')
    if (col && active) col.scrollTop = active.offsetTop - col.clientHeight / 2 + active.clientHeight / 2
  }
})
</script>

<style scoped>
.time-select {
  display: flex;
  width: fit-content;
  padding: 6px;
  border-radius: var(--pm-radius-md);
  background: rgb(var(--v-theme-surface));
  box-shadow: var(--pm-shadow-md);
}

.time-select__col {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 2px;
  max-height: 224px;
  overflow-x: hidden;
  overflow-y: auto;
  scrollbar-width: none;
}

.time-select__col::-webkit-scrollbar {
  display: none;
}

.time-select__sep {
  width: 1px;
  margin: 4px 6px;
  background: rgba(var(--v-border-color), 0.15);
}

/* Champ en lecture seule : pas de texte sélectionné au clic. */
.time-select__field :deep(input) {
  cursor: pointer;
  user-select: none;
}

.time-select__field :deep(input)::selection {
  background: transparent;
}

.time-select__cell {
  width: 48px;
  padding: 6px 0;
  border: none;
  border-radius: var(--pm-radius-sm);
  background: none;
  color: rgb(var(--v-theme-on-surface));
  font-size: var(--pm-text-md);
  font-variant-numeric: tabular-nums;
  cursor: pointer;
}

.time-select__cell:hover {
  background: rgba(var(--v-theme-primary), var(--pm-alpha-8));
}

.time-select__cell--active {
  background: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-pmWhite));
  font-weight: 700;
}

.time-select__cell--active:hover {
  background: rgb(var(--v-theme-primary));
}
</style>
