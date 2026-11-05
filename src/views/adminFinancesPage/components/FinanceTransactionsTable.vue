<template>
  <div class="d-flex flex-column ga-3">
    <!-- Barre d'outils : recherche, filtre "non classées", actions groupées -->
    <div class="d-flex flex-wrap align-center ga-2">
      <v-text-field
        v-model="search"
        :prepend-inner-icon="mdiMagnify"
        placeholder="Rechercher (libellé, commerce, commentaire)"
        variant="solo-filled"
        flat
        rounded="pill"
        density="compact"
        hide-details
        clearable
        class="search-field"
      />
      <v-chip
        :variant="onlyUnclassified ? 'flat' : 'outlined'"
        :color="onlyUnclassified ? 'primary' : undefined"
        :prepend-icon="mdiTagOffOutline"
        rounded="pill"
        @click="onlyUnclassified = !onlyUnclassified"
      >
        Non classées ({{ unclassifiedCount }})
      </v-chip>
      <v-chip
        :prepend-icon="sortOrder === 'desc' ? mdiSortCalendarDescending : mdiSortCalendarAscending"
        variant="outlined"
        rounded="pill"
        :title="
          sortOrder === 'desc' ? 'Afficher les plus anciennes en premier' : 'Afficher les plus récentes en premier'
        "
        @click="toggleSortOrder"
      >
        {{ sortOrder === 'desc' ? 'Plus récentes' : 'Plus anciennes' }}
      </v-chip>
      <v-spacer />
      <template v-if="selectedIds.length">
        <span class="fin-text text-medium-emphasis">{{ selectedIds.length }} sélectionnée(s)</span>
        <v-menu>
          <template #activator="{ props: menuProps }">
            <v-btn
              v-bind="menuProps"
              :prepend-icon="mdiFolderArrowRightOutline"
              size="small"
              color="primary"
              variant="tonal"
              rounded="pill"
            >
              Classer dans…
            </v-btn>
          </template>
          <SectionMenuList :sections="selectionSections" @select="assignSelection" />
        </v-menu>
        <v-btn :icon="mdiClose" size="small" variant="text" title="Désélectionner" @click="selectedIds = []" />
      </template>
    </div>

    <v-table density="comfortable" class="finance-table" hover>
      <thead>
        <tr>
          <th class="col-check">
            <v-checkbox-btn
              :model-value="allPageSelected"
              :indeterminate="somePageSelected && !allPageSelected"
              density="compact"
              @update:model-value="togglePageSelection"
            />
          </th>
          <th class="col-date">
            <button type="button" class="sort-header" @click="toggleSortOrder">
              Date
              <v-icon :icon="sortOrder === 'desc' ? mdiArrowDown : mdiArrowUp" size="14" />
            </button>
          </th>
          <th>Libellé</th>
          <th class="col-section">Section</th>
          <th class="text-right col-amount">Montant</th>
          <th class="col-actions" />
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="transaction in pageItems"
          :key="transaction.id"
          draggable="true"
          class="finance-row"
          :class="{ 'finance-row--selected': selectedIds.includes(transaction.id) }"
          @dragstart="onDragStart($event, transaction)"
          @dragend="emit('drag-end')"
        >
          <td class="col-check">
            <v-checkbox-btn
              :model-value="selectedIds.includes(transaction.id)"
              density="compact"
              @update:model-value="toggleSelection(transaction.id)"
            />
          </td>
          <td class="col-date text-no-wrap">
            <v-icon :icon="mdiDragVertical" size="16" class="drag-handle mr-1" />{{ formatDate(transaction.date) }}
          </td>
          <td class="label-cell">
            <!-- Nom du commerce (correspondance) en titre, libellé du relevé derrière un "i" -->
            <template v-if="aliasFor(transaction.label)">
              <span class="label-alias">{{ aliasFor(transaction.label) }}</span>
              <FinanceOriginalLabel :label="transaction.label" />
            </template>
            <span v-else :title="transaction.label">{{ transaction.label }}</span>
            <v-icon
              v-if="transaction.source === 'manual'"
              :icon="mdiPencilOutline"
              size="12"
              class="ml-1 text-medium-emphasis"
              title="Ajoutée à la main"
            />
            <div v-if="transaction.comment" class="row-comment mt-1">
              <v-icon :icon="mdiCommentTextOutline" size="13" class="mr-1" />{{ transaction.comment }}
            </div>
          </td>
          <td class="col-section">
            <v-menu>
              <template #activator="{ props: menuProps }">
                <v-chip
                  v-bind="menuProps"
                  size="small"
                  rounded="pill"
                  :variant="transaction.sectionId ? 'tonal' : 'outlined'"
                  class="section-chip"
                >
                  <span
                    v-if="transaction.sectionId"
                    class="section-dot mr-2"
                    :style="{ background: colorFor(transaction.sectionId) }"
                  />
                  <span class="text-truncate">{{
                    sectionsById.get(transaction.sectionId ?? -1)?.name ?? 'Non classé'
                  }}</span>
                </v-chip>
              </template>
              <SectionMenuList
                :sections="sectionsOfMonth(transaction.date.slice(0, 7))"
                @select="(sectionId) => emit('assign', [transaction.id], sectionId)"
              />
            </v-menu>
          </td>
          <td
            class="text-right font-weight-bold text-no-wrap"
            :class="transaction.amount < 0 ? 'text-error' : 'text-success'"
          >
            {{ transaction.amount > 0 ? '+' : '' }}{{ formatEuro(transaction.amount) }}
          </td>
          <td class="col-actions text-no-wrap">
            <FinanceCommentMenu
              :comment="transaction.comment"
              @save="(comment) => emit('comment', transaction.id, comment)"
            />
            <v-btn
              :icon="mdiStorefrontOutline"
              size="x-small"
              variant="text"
              :title="aliasFor(transaction.label) ? 'Modifier le nom du commerce' : 'Nommer le commerce'"
              @click="emit('alias', transaction)"
            />
            <v-btn
              :icon="mdiPencil"
              size="x-small"
              variant="text"
              title="Modifier"
              @click="emit('edit', transaction)"
            />
            <v-btn
              :icon="mdiDeleteOutline"
              size="x-small"
              variant="text"
              title="Supprimer"
              @click="emit('delete', transaction)"
            />
          </td>
        </tr>
        <tr v-if="!filteredItems.length">
          <td colspan="6" class="text-center text-medium-emphasis py-8">
            {{
              transactions.length
                ? 'Aucune ligne ne correspond.'
                : 'Aucune ligne sur cette période — importe un relevé ou ajoute une ligne.'
            }}
          </td>
        </tr>
      </tbody>
    </v-table>

    <div v-if="pageCount > 1" class="d-flex justify-center">
      <v-pagination v-model="page" :length="pageCount" density="compact" rounded="circle" :total-visible="7" />
    </div>
  </div>
</template>

<script setup lang="ts">
import {
  mdiArrowDown,
  mdiArrowUp,
  mdiClose,
  mdiCommentTextOutline,
  mdiDeleteOutline,
  mdiDragVertical,
  mdiFolderArrowRightOutline,
  mdiMagnify,
  mdiPencil,
  mdiPencilOutline,
  mdiSortCalendarAscending,
  mdiSortCalendarDescending,
  mdiStorefrontOutline,
  mdiTagOffOutline
} from '@mdi/js'
import { computed, ref, watch } from 'vue'
import { formatEuro } from '../helpers/financePalette'
import type { IFinanceSection, IFinanceTransaction } from '../interfaces/IFinance'
import FinanceCommentMenu from './FinanceCommentMenu.vue'
import FinanceOriginalLabel from './FinanceOriginalLabel.vue'
import SectionMenuList from './SectionMenuList.vue'

const props = defineProps<{
  transactions: IFinanceTransaction[]
  sections: IFinanceSection[]
  colorFor: (sectionId: number) => string
  // Vrai nom du commerce pour un libellé (correspondances), null si aucune
  aliasFor: (label: string) => string | null
}>()

const emit = defineEmits<{
  assign: [ids: number[], sectionId: number | null]
  edit: [transaction: IFinanceTransaction]
  comment: [id: number, comment: string]
  delete: [transaction: IFinanceTransaction]
  alias: [transaction: IFinanceTransaction]
  'drag-start': []
  'drag-end': []
}>()

const PAGE_SIZE = 50

const search = ref('')
const onlyUnclassified = ref(false)
const page = ref(1)
const selectedIds = ref<number[]>([])

const sectionsById = computed(() => new Map(props.sections.map((s) => [s.id, s])))

// Sections mensuelles : une ligne ne se classe que dans une section de son mois. Une sélection
// à cheval sur plusieurs mois ne peut qu'être déclassée.
const sectionsOfMonth = (month: string) => props.sections.filter((s) => s.month === month)
const selectionSections = computed(() => {
  const months = new Set(
    props.transactions.filter((t) => selectedIds.value.includes(t.id)).map((t) => t.date.slice(0, 7))
  )
  return months.size === 1 ? sectionsOfMonth([...months][0]!) : []
})

const unclassifiedCount = computed(() => props.transactions.filter((t) => !t.sectionId).length)

// Ordre des lignes par date (plus récentes d'abord par défaut), mémorisé sur cet appareil
const SORT_STORAGE_KEY = 'finance-transactions-sort'
const readSortOrder = (): 'desc' | 'asc' => {
  try {
    return localStorage.getItem(SORT_STORAGE_KEY) === 'asc' ? 'asc' : 'desc'
  } catch {
    return 'desc'
  }
}
const sortOrder = ref<'desc' | 'asc'>(readSortOrder())
const toggleSortOrder = () => {
  sortOrder.value = sortOrder.value === 'desc' ? 'asc' : 'desc'
  page.value = 1
  try {
    localStorage.setItem(SORT_STORAGE_KEY, sortOrder.value)
  } catch {
    // stockage indisponible (navigation privée) : l'ordre vaut pour la session seulement
  }
}

const filteredItems = computed(() => {
  const query = (search.value ?? '').trim().toLowerCase()
  const items = props.transactions.filter(
    (t) =>
      (!onlyUnclassified.value || !t.sectionId) &&
      (!query ||
        t.label.toLowerCase().includes(query) ||
        t.comment.toLowerCase().includes(query) ||
        !!props.aliasFor(t.label)?.toLowerCase().includes(query))
  )
  // Tri explicite (les lignes ajoutées à la main arrivent en tête de liste côté client)
  const direction = sortOrder.value === 'desc' ? -1 : 1
  return items.sort((a, b) => direction * (a.date.localeCompare(b.date) || a.id - b.id))
})

const pageCount = computed(() => Math.ceil(filteredItems.value.length / PAGE_SIZE))
const pageItems = computed(() => filteredItems.value.slice((page.value - 1) * PAGE_SIZE, page.value * PAGE_SIZE))

const allPageSelected = computed(
  () => pageItems.value.length > 0 && pageItems.value.every((t) => selectedIds.value.includes(t.id))
)
const somePageSelected = computed(() => pageItems.value.some((t) => selectedIds.value.includes(t.id)))

const formatDate = (iso: string) => {
  const [year, month, day] = iso.split('-')
  return `${day}/${month}/${year?.slice(2)}`
}

const toggleSelection = (id: number) => {
  selectedIds.value = selectedIds.value.includes(id)
    ? selectedIds.value.filter((i) => i !== id)
    : [...selectedIds.value, id]
}

const togglePageSelection = () => {
  const pageIds = pageItems.value.map((t) => t.id)
  selectedIds.value = allPageSelected.value
    ? selectedIds.value.filter((id) => !pageIds.includes(id))
    : [...new Set([...selectedIds.value, ...pageIds])]
}

const assignSelection = (sectionId: number | null) => {
  emit('assign', [...selectedIds.value], sectionId)
  selectedIds.value = []
}

// Glisser une ligne sélectionnée emporte toute la sélection ; une ligne non sélectionnée part seule.
const onDragStart = (event: DragEvent, transaction: IFinanceTransaction) => {
  const ids = selectedIds.value.includes(transaction.id) ? [...selectedIds.value] : [transaction.id]
  event.dataTransfer?.setData('application/x-finance-ids', JSON.stringify(ids))
  if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move'
  emit('drag-start')
}

defineExpose({ clearSelection: () => (selectedIds.value = []) })

watch([search, onlyUnclassified, () => props.transactions.length], () => {
  if (page.value > Math.max(pageCount.value, 1)) page.value = 1
})
watch([search, onlyUnclassified], () => {
  page.value = 1
})
</script>

<style scoped>
.search-field {
  max-width: 280px;
  min-width: 200px;
}

.finance-table {
  background: transparent;
}

.finance-row {
  cursor: grab;
}

.finance-row:active {
  cursor: grabbing;
}

.finance-row--selected {
  background: rgba(var(--v-theme-primary), var(--pm-alpha-8));
}

.drag-handle {
  opacity: var(--pm-alpha-35);
}

/* Libellé complet sur plusieurs lignes : les libellés BNP détaillés dépassent souvent 100
   caractères, les couper cachait l'info utile (demande utilisateur). max-width: 0 + width: 100%
   = la colonne prend la place restante sans élargir le tableau. */
.label-cell {
  max-width: 0;
  width: 100%;
  overflow-wrap: anywhere;
  white-space: normal;
  line-height: 1.35;
  padding-top: 8px !important;
  padding-bottom: 8px !important;
}

.col-check {
  width: 40px;
  padding-right: 0 !important;
}

.col-date {
  width: 110px;
}

.col-section {
  width: 170px;
}

.section-chip {
  max-width: 160px;
}

.section-dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
}

.col-amount {
  width: 120px;
}

.col-actions {
  width: 108px;
}

.row-comment {
  font-size: var(--pm-text-sm);
  font-weight: 400;
  font-style: italic;
  opacity: var(--pm-alpha-75);
}

.sort-header {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  font: inherit;
  color: inherit;
  cursor: pointer;
}
</style>
