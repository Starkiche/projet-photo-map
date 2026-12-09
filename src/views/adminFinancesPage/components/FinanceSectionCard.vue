<!-- Zone de dépôt (glisser natif) pour les lignes du tableau principal ; la poignée à gauche sert à
     réordonner la section elle-même (vuedraggable, mode fallback souris, cf. FinanceSectionsPanel).
     Aucun commentaire DANS le <template> avant la div racine : Vue en ferait un fragment, et
     vuedraggable ne retrouverait plus l'élément glissé ("Cannot read properties of null"). -->
<template>
  <div
    class="section-card d-flex align-center ga-3 pa-3 rounded-lg"
    :class="{ 'section-card--over': isOver, 'section-card--dragging': isDragging }"
    :style="{ '--section-color': item.color }"
    @dragover.prevent="isOver = true"
    @dragleave="isOver = false"
    @drop.prevent="onDrop"
    role="button"
    tabindex="0"
    @click="item.sectionId !== null && emit('open', item.sectionId)"
    @keydown.enter.self.prevent="item.sectionId !== null && emit('open', item.sectionId)"
  >
    <v-icon
      v-if="item.sectionId !== null"
      :icon="mdiDragVertical"
      size="18"
      class="section-handle flex-shrink-0"
      title="Glisser pour déplacer la section"
      @click.stop
    />
    <v-avatar v-if="item.sectionId === null" size="34" variant="tonal">
      <v-icon :icon="mdiTagOffOutline" size="16" class="text-medium-emphasis" />
    </v-avatar>
    <FinanceColorPicker v-else :color-index="item.colorIndex ?? -1" @select="emit('color', item.sectionId, $event)">
      <template #activator="{ props: pickerProps }">
        <v-avatar
          v-bind="pickerProps"
          :color="item.color"
          size="34"
          class="color-avatar"
          title="Changer la couleur"
          @click.stop
        >
          <v-icon :icon="mdiFolderOutline" size="16" color="white" />
        </v-avatar>
      </template>
    </FinanceColorPicker>
    <div class="d-flex flex-column flex-grow-1 overflow-hidden">
      <span class="fin-text font-weight-bold text-truncate">{{ item.name }}</span>
      <span class="fin-small text-medium-emphasis">
        {{ item.count }} ligne{{ item.count > 1 ? 's' : '' }}
        <template v-if="isNet && item.income">
          · {{ formatEuro(-item.expenses) }} / +{{ formatEuro(item.income) }}</template
        ><template v-else-if="item.income"> · +{{ formatEuro(item.income) }}</template>
      </span>
    </div>
    <div class="d-flex flex-column align-end">
      <span class="fin-text font-weight-bold text-no-wrap" :class="{ 'text-success': isNet && net > 0 }">
        {{ isNet && net > 0 ? '+' : '' }}{{ formatEuro(isNet ? net : -item.expenses) }}
      </span>
      <span class="fin-small text-medium-emphasis">{{ isNet && item.income ? 'net' : 'dépensés' }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { mdiDragVertical, mdiFolderOutline, mdiTagOffOutline } from '@mdi/js'
import { computed, ref } from 'vue'
import { formatEuro } from '../helpers/financePalette'
import type { ISectionSummary } from '../interfaces/IFinance'
import FinanceColorPicker from './FinanceColorPicker.vue'

const props = defineProps<{ item: ISectionSummary; isDragging: boolean }>()

const emit = defineEmits<{
  drop: [sectionId: number | null, ids: number[]]
  open: [sectionId: number]
  color: [sectionId: number, colorIndex: number]
}>()

const isOver = ref(false)

// Section : total net (revenus/remboursements de la section déduits des dépenses). "Non classé"
// garde ses seules dépenses : ses revenus (salaire...) n'ont rien à voir avec les dépenses non classées.
const isNet = computed(() => props.item.sectionId !== null)
const net = computed(() => props.item.income - props.item.expenses)

const onDrop = (event: DragEvent) => {
  isOver.value = false
  const raw = event.dataTransfer?.getData('application/x-finance-ids')
  if (!raw) return
  try {
    const ids = JSON.parse(raw) as number[]
    if (Array.isArray(ids) && ids.length) emit('drop', props.item.sectionId, ids)
  } catch {
    // Dépôt d'autre chose qu'une ligne du tableau : ignoré
  }
}
</script>

<style scoped>
.section-card {
  border: 1px solid rgba(var(--v-theme-on-surface), var(--pm-alpha-12));
  border-left: 4px solid var(--section-color);
  background: rgb(var(--v-theme-surface));
  cursor: pointer;
  transition:
    background 0.15s ease,
    border-color 0.15s ease,
    transform 0.15s ease;
}

.section-card:hover {
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-4));
}

.color-avatar {
  cursor: pointer;
  transition: transform 0.12s ease;
}

.color-avatar:hover {
  transform: scale(1.1);
}

.section-handle {
  cursor: grab;
  opacity: var(--pm-alpha-35);
  margin-left: -6px;
  margin-right: -6px;
}

.section-handle:hover {
  opacity: var(--pm-alpha-90);
}

/* Pendant un glisser de lignes : toutes les cartes signalent qu'elles acceptent un dépôt */
.section-card--dragging {
  border-style: dashed;
  border-left-style: solid;
}

.section-card--over {
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
  border-color: rgb(var(--v-theme-primary));
  transform: scale(1.02);
}
</style>
