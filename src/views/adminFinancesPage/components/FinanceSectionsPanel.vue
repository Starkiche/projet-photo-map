<template>
  <div class="d-flex flex-column ga-3">
    <!-- Groupes ("super sections"), réordonnables par leur poignée -->
    <draggable
      v-model="localGroups"
      item-key="id"
      handle=".group-handle"
      class="d-flex flex-column ga-3"
      :animation="180"
      :force-fallback="true"
      @end="emitLayout"
    >
      <template #item="{ element: group }">
        <div class="group-block rounded-lg pa-2" :style="{ '--group-color': group.color }">
          <div class="d-flex align-center ga-2 px-1 pb-2">
            <v-icon :icon="mdiDragVertical" size="18" class="group-handle" title="Glisser pour déplacer le groupe" />
            <v-btn
              :icon="collapsed.has(group.id) ? mdiChevronRight : mdiChevronDown"
              size="x-small"
              variant="text"
              @click="toggleCollapsed(group.id)"
            />
            <FinanceColorPicker :color-index="group.colorIndex" @select="emit('group-color', group.id, $event)">
              <template #activator="{ props: pickerProps }">
                <span v-bind="pickerProps" class="group-dot flex-shrink-0" title="Changer la couleur du groupe" />
              </template>
            </FinanceColorPicker>
            <v-text-field
              v-if="renamingGroupId === group.id"
              v-model="renameValue"
              density="compact"
              variant="outlined"
              hide-details
              autofocus
              class="flex-grow-1"
              @keyup.enter="submitRename"
              @keyup.esc="renamingGroupId = null"
              @blur="submitRename"
            />
            <span v-else class="fin-h3 text-truncate flex-grow-1">{{ group.name }}</span>
            <div class="d-flex flex-column align-end">
              <!-- Total net du groupe : somme des totaux nets de ses sections -->
              <span
                class="fin-text font-weight-bold text-no-wrap"
                :class="{ 'text-success': group.income - group.expenses > 0 }"
              >
                {{ group.income - group.expenses > 0 ? '+' : '' }}{{ formatEuro(group.income - group.expenses) }}
              </span>
              <span class="fin-small text-medium-emphasis text-no-wrap">
                {{ group.sections.length }} section{{ group.sections.length > 1 ? 's' : '' }}
              </span>
            </div>
            <v-menu>
              <template #activator="{ props: menuProps }">
                <PmIconBtn :icon="mdiDotsVertical" label="Plus d’actions" size="sm" v-bind="menuProps" />
              </template>
              <v-list density="compact">
                <v-list-item :prepend-icon="mdiPencil" title="Renommer" @click="startRename(group)" />
                <v-list-item
                  :prepend-icon="mdiDeleteOutline"
                  base-color="error"
                  title="Supprimer le groupe"
                  @click="emit('delete-group', group.id)"
                />
              </v-list>
            </v-menu>
          </div>
          <draggable
            v-show="!collapsed.has(group.id)"
            v-model="group.sections"
            item-key="sectionId"
            group="finance-sections"
            handle=".section-handle"
            class="d-flex flex-column ga-2 section-list"
            :class="{ 'section-list--empty': !group.sections.length }"
            :animation="180"
            :force-fallback="true"
            @end="emitLayout"
          >
            <template #item="{ element: section }">
              <FinanceSectionCard
                :item="section"
                :is-dragging="isDragging"
                @drop="onCardDrop"
                @color="onSectionColor"
                @open="emit('open', $event)"
              />
            </template>
          </draggable>
        </div>
      </template>
    </draggable>

    <!-- Sections hors groupe -->
    <div>
      <div v-if="localGroups.length" class="fin-small text-medium-emphasis font-weight-bold text-uppercase mb-2 px-1">
        Sans groupe
      </div>
      <draggable
        v-model="localUngrouped"
        item-key="sectionId"
        group="finance-sections"
        handle=".section-handle"
        class="d-flex flex-column ga-2 section-list"
        :class="{ 'section-list--empty': !localUngrouped.length && localGroups.length }"
        :animation="180"
        :force-fallback="true"
        @end="emitLayout"
      >
        <template #item="{ element: section }">
          <FinanceSectionCard
            :item="section"
            :is-dragging="isDragging"
            @drop="onCardDrop"
            @color="onSectionColor"
            @open="emit('open', $event)"
          />
        </template>
      </draggable>
    </div>

    <!-- "Non classé" : cible de dépôt pour déclasser, jamais déplaçable -->
    <FinanceSectionCard :item="unclassified" :is-dragging="isDragging" @drop="onCardDrop" @color="onSectionColor" />

    <div class="d-flex flex-wrap ga-2">
      <FinanceInlineCreate
        label="Nouvelle section"
        placeholder="Ex : Vacances Espagne"
        :icon="mdiPlus"
        class="flex-grow-1"
        @create="emit('create-section', $event)"
      />
      <FinanceInlineCreate
        label="Nouveau groupe"
        placeholder="Ex : Frais fixes"
        :icon="mdiFolderMultipleOutline"
        class="flex-grow-1"
        @create="emit('create-group', $event)"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import {
  mdiChevronDown,
  mdiChevronRight,
  mdiDeleteOutline,
  mdiDotsVertical,
  mdiDragVertical,
  mdiFolderMultipleOutline,
  mdiPencil,
  mdiPlus
} from '@mdi/js'
import { nextTick, ref, watch } from 'vue'
import draggable from 'vuedraggable'
import { formatEuro } from '../helpers/financePalette'
import type { IFinanceLayout, IGroupSummary, ISectionSummary } from '../interfaces/IFinance'
import FinanceColorPicker from './FinanceColorPicker.vue'
import FinanceInlineCreate from './FinanceInlineCreate.vue'
import FinanceSectionCard from './FinanceSectionCard.vue'

const props = defineProps<{
  groups: IGroupSummary[]
  ungrouped: ISectionSummary[]
  unclassified: ISectionSummary
  isDragging: boolean
}>()

const emit = defineEmits<{
  'create-section': [name: string]
  'create-group': [name: string]
  'rename-group': [id: number, name: string]
  'delete-group': [id: number]
  'group-color': [id: number, colorIndex: number]
  'section-color': [id: number, colorIndex: number]
  drop: [sectionId: number | null, ids: number[]]
  open: [sectionId: number]
  layout: [layout: IFinanceLayout]
}>()

// Copies locales manipulées par vuedraggable, resynchronisées à chaque changement venant du parent
// (nouvelle section, totaux recalculés après un classement...)
const localGroups = ref<IGroupSummary[]>([])
const localUngrouped = ref<ISectionSummary[]>([])
const collapsed = ref(new Set<number>())
const renamingGroupId = ref<number | null>(null)
const renameValue = ref('')

watch(
  () => [props.groups, props.ungrouped],
  () => {
    localGroups.value = props.groups.map((g) => ({ ...g, sections: [...g.sections] }))
    localUngrouped.value = [...props.ungrouped]
  },
  { immediate: true, deep: true }
)

// Agencement complet à plat : groupes dans l'ordre affiché, puis sections (celles de chaque groupe
// dans l'ordre, puis celles sans groupe) — leur position globale suit cet ordre.
const emitLayout = async () => {
  await nextTick()
  emit('layout', {
    groups: localGroups.value.map((g) => g.id),
    sections: [
      ...localGroups.value.flatMap((g) => g.sections.map((s) => ({ id: s.sectionId!, groupId: g.id }))),
      ...localUngrouped.value.map((s) => ({ id: s.sectionId!, groupId: null }))
    ]
  })
}

const onCardDrop = (sectionId: number | null, ids: number[]) => emit('drop', sectionId, ids)
const onSectionColor = (sectionId: number, colorIndex: number) => emit('section-color', sectionId, colorIndex)

const toggleCollapsed = (id: number) => {
  const next = new Set(collapsed.value)
  if (next.has(id)) next.delete(id)
  else next.add(id)
  collapsed.value = next
}

const startRename = (group: IGroupSummary) => {
  renameValue.value = group.name
  renamingGroupId.value = group.id
}

const submitRename = () => {
  const id = renamingGroupId.value
  if (id === null) return
  renamingGroupId.value = null
  const group = localGroups.value.find((g) => g.id === id)
  if (group && renameValue.value.trim() && renameValue.value.trim() !== group.name) {
    emit('rename-group', id, renameValue.value.trim())
  }
}
</script>

<style scoped>
.group-block {
  border: 1px solid rgba(var(--v-theme-on-surface), var(--pm-alpha-12));
  border-top: 3px solid var(--group-color);
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-4));
}

.group-handle {
  cursor: grab;
  opacity: var(--pm-alpha-35);
}

.group-handle:hover {
  opacity: var(--pm-alpha-90);
}

.group-dot {
  width: 14px;
  height: 14px;
  cursor: pointer;
  border-radius: 50%;
  background: var(--group-color);
}

/* Liste vide : garde une hauteur pour pouvoir y déposer une section */
.section-list--empty {
  position: relative;
  min-height: 48px;
  border: 1px dashed rgba(var(--v-theme-on-surface), var(--pm-alpha-18));
  border-radius: var(--pm-radius-sm);
}

/* Texte d'aide en pseudo-élément, pas en vrai nœud : un enfant non-item dans la liste (slot footer +
   v-if) fait planter vuedraggable 4 ("Cannot read properties of null (reading 'element')") */
.section-list--empty::before {
  content: 'Glisse une section ici (poignée ⋮)';
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: var(--pm-text-xs);
  opacity: var(--pm-alpha-60);
  pointer-events: none;
}

/* Fantôme vuedraggable pendant le déplacement d'une section/d'un groupe */
:deep(.sortable-ghost) {
  opacity: var(--pm-alpha-35);
}
</style>
