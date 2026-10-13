<template>
  <div class="finances-page pa-4 pa-md-8">
    <!-- En-tête -->
    <div class="d-flex flex-wrap align-center justify-space-between ga-4 mb-6">
      <div class="d-flex align-center ga-4">
        <v-avatar color="primary" size="52">
          <v-icon :icon="mdiWalletOutline" size="28" color="white" />
        </v-avatar>
        <div>
          <div class="fin-h1 font-weight-bold">Finances</div>
          <div class="fin-text text-medium-emphasis">Relevés, dépenses et sections</div>
        </div>
      </div>
      <div class="d-flex flex-wrap ga-2">
        <v-btn :prepend-icon="mdiArrowLeft" variant="text" @click="router.push({ name: RouteName.ADMIN })">Admin</v-btn>
        <v-btn :prepend-icon="mdiPlus" variant="outlined" rounded="pill" @click="openAddDialog">
          Ajouter une ligne
        </v-btn>
        <v-btn
          :prepend-icon="mdiTrayArrowUp"
          variant="flat"
          color="primary"
          rounded="pill"
          @click="isImportOpen = true"
        >
          Importer un relevé
        </v-btn>
      </div>
    </div>

    <!-- Sélecteur de période -->
    <div class="d-flex align-center flex-wrap ga-2 mb-5">
      <v-btn :icon="mdiChevronLeft" variant="text" size="small" :disabled="!canGoPrevious" @click="shiftMonth(-1)" />
      <v-menu>
        <template #activator="{ props: menuProps }">
          <v-btn v-bind="menuProps" variant="tonal" rounded="pill" :append-icon="mdiChevronDown" class="period-btn">
            {{ periodLabel }}
          </v-btn>
        </template>
        <v-list density="compact" max-height="360">
          <v-list-item title="Toutes les périodes" :active="period === 'all'" @click="period = 'all'" />
          <v-divider />
          <v-list-item
            v-for="month in availableMonths"
            :key="month"
            :title="formatMonth(month)"
            :active="period === month"
            @click="period = month"
          />
        </v-list>
      </v-menu>
      <v-btn :icon="mdiChevronRight" variant="text" size="small" :disabled="!canGoNext" @click="shiftMonth(1)" />
    </div>

    <v-row v-if="isLoading">
      <v-col v-for="i in 3" :key="i" cols="12" sm="4"><v-skeleton-loader type="card" height="96" /></v-col>
    </v-row>

    <template v-else>
      <!-- Chiffres clés de la période -->
      <v-row class="mb-2">
        <v-col v-for="stat in periodStats" :key="stat.label" cols="12" sm="4">
          <v-card rounded="xl" flat border class="pa-5">
            <div class="d-flex align-center ga-2 text-medium-emphasis mb-1">
              <v-icon :icon="stat.icon" size="18" />
              <span class="fin-text">{{ stat.label }}</span>
            </div>
            <div class="fin-h1 font-weight-bold" :class="stat.class">{{ stat.value }}</div>
          </v-card>
        </v-col>
      </v-row>

      <!-- Répartition des dépenses : pleine rangée, centrée, sous les chiffres clés -->
      <v-row justify="center" class="mb-2">
        <v-col cols="12" lg="10" xl="8">
          <v-card rounded="xl" flat border class="pa-4 pa-md-6">
            <div class="fin-h3 font-weight-bold mb-2 text-center">Répartition des dépenses</div>
            <div class="d-flex flex-wrap align-center justify-center ga-4 mb-5">
              <div v-if="groups.length" class="d-flex ga-1">
                <v-chip
                  v-for="mode in CHART_MODES"
                  :key="mode.value"
                  size="small"
                  rounded="pill"
                  :color="chartMode === mode.value ? 'primary' : undefined"
                  :variant="chartMode === mode.value ? 'flat' : 'outlined'"
                  @click="chartMode = mode.value"
                >
                  {{ mode.label }}
                </v-chip>
              </div>
              <div class="d-flex ga-1">
                <v-chip
                  size="small"
                  rounded="pill"
                  :color="chartScope === 'all' ? 'primary' : undefined"
                  :variant="chartScope === 'all' ? 'flat' : 'outlined'"
                  @click="chartScope = 'all'"
                >
                  Tout
                </v-chip>
                <v-chip
                  size="small"
                  rounded="pill"
                  :color="chartScope === 'period' ? 'primary' : undefined"
                  :variant="chartScope === 'period' ? 'flat' : 'outlined'"
                  :disabled="period === 'all'"
                  @click="chartScope = 'period'"
                >
                  Période
                </v-chip>
              </div>
            </div>
            <FinanceDonutChart :slices="donutSlices" horizontal />
          </v-card>
        </v-col>
      </v-row>

      <v-row>
        <!-- Tableau principal -->
        <v-col cols="12" lg="8">
          <v-card rounded="xl" flat border class="pa-4 pa-md-5">
            <div class="d-flex align-center justify-space-between mb-3">
              <div class="fin-h3 font-weight-bold">Opérations · {{ periodLabel }}</div>
              <span class="fin-small text-medium-emphasis d-none d-md-inline">
                Glisse une ligne (ou une sélection) sur une section pour la classer
              </span>
            </div>
            <FinanceTransactionsTable
              :transactions="periodTransactions"
              :sections="sections"
              :color-for="colorForSection"
              @assign="assignToSection"
              @edit="openEditDialog"
              @comment="(id, comment) => updateTransaction(id, { comment })"
              @delete="confirmDelete"
              @drag-start="isDragging = true"
              @drag-end="isDragging = false"
            />
          </v-card>
        </v-col>

        <!-- Sections : colonne sur toute la hauteur du tableau, sans défilement interne -->
        <v-col cols="12" lg="4">
          <v-card rounded="xl" flat border class="pa-4 pa-md-5 h-100">
            <div class="fin-h3 font-weight-bold mb-1">Sections</div>
            <div class="fin-small text-medium-emphasis mb-3">
              Totaux toutes périodes confondues · poignée ⋮ pour réordonner ou changer de groupe
            </div>
            <FinanceSectionsPanel
              :groups="groupSummaries"
              :ungrouped="ungroupedSummaries"
              :unclassified="unclassifiedSummary"
              :is-dragging="isDragging"
              @create-section="createSection"
              @create-group="createGroup"
              @rename-group="renameGroup"
              @group-color="setGroupColor"
              @section-color="setSectionColor"
              @delete-group="onDeleteGroup"
              @layout="saveLayout"
              @drop="onDropOnSection"
              @open="openSectionId = $event"
            />
          </v-card>
        </v-col>
      </v-row>
    </template>

    <FinanceImportDialog v-model="isImportOpen" :is-importing="isImporting" @import="onImport" />
    <FinanceTransactionDialog
      v-model="isTransactionDialogOpen"
      :transaction="editedTransaction"
      :sections="sections"
      :default-date="defaultNewDate"
      @submit="onSubmitTransaction"
    />
    <FinanceSectionDialog
      :section="openSection"
      :transactions="openSectionTransactions"
      :color="openSection ? colorForSection(openSection.id) : ''"
      @close="openSectionId = null"
      @rename="renameSection"
      @color="setSectionColor"
      @delete="onDeleteSection"
      @unassign="(id) => assignToSection([id], null)"
    />
  </div>
</template>

<script setup lang="ts">
import { useFinance } from '@/composables/finance/useFinance'
import RouteName from '@/router/RouteName'
import { useLoaderStore } from '@/stores/loaderStore'
import { useThemeStore } from '@/stores/themeStore'
import {
  mdiArrowLeft,
  mdiChevronDown,
  mdiChevronLeft,
  mdiChevronRight,
  mdiPlus,
  mdiScaleBalance,
  mdiTrayArrowDown,
  mdiTrayArrowUp,
  mdiWalletOutline,
  mdiCashMinus
} from '@mdi/js'
import { storeToRefs } from 'pinia'
import { computed, onMounted, ref, watch } from 'vue'
import './finance.css'
import { useRouter } from 'vue-router'
import FinanceDonutChart from './components/FinanceDonutChart.vue'
import FinanceImportDialog from './components/FinanceImportDialog.vue'
import FinanceSectionDialog from './components/FinanceSectionDialog.vue'
import FinanceSectionsPanel from './components/FinanceSectionsPanel.vue'
import FinanceTransactionDialog from './components/FinanceTransactionDialog.vue'
import FinanceTransactionsTable from './components/FinanceTransactionsTable.vue'
import {
  FINANCE_PALETTE_SIZE,
  formatEuro,
  OTHER_COLOR,
  sectionColor,
  UNCLASSIFIED_COLOR
} from './helpers/financePalette'
import type {
  IDonutSlice,
  IFinanceTransaction,
  IGroupSummary,
  IParsedBankTransaction,
  ISectionSummary
} from './interfaces/IFinance'

const router = useRouter()
const loaderStore = useLoaderStore()
const { isDarkMode } = storeToRefs(useThemeStore())
const {
  transactions,
  sections,
  groups,
  sectionsById,
  isLoading,
  load,
  importTransactions,
  createTransaction,
  updateTransaction,
  assignToSection,
  deleteTransaction,
  createSection,
  renameSection,
  setSectionColor,
  deleteSection,
  createGroup,
  renameGroup,
  setGroupColor,
  deleteGroup,
  saveLayout
} = useFinance()

const CHART_MODES = [
  { value: 'sections', label: 'Sections' },
  { value: 'groups', label: 'Groupes' }
] as const

// 'all' ou 'YYYY-MM'
const period = ref<string>('all')
const chartScope = ref<'all' | 'period'>('all')
const chartMode = ref<'sections' | 'groups'>('sections')
const isDragging = ref(false)
const isImportOpen = ref(false)
const isImporting = ref(false)
const isTransactionDialogOpen = ref(false)
const editedTransaction = ref<IFinanceTransaction | null>(null)
const openSectionId = ref<number | null>(null)

const currentMonth = () => new Date().toISOString().slice(0, 7)

const formatMonth = (month: string) => {
  const [year, m] = month.split('-').map(Number)
  const label = new Date(year!, m! - 1, 1).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })
  return label.charAt(0).toUpperCase() + label.slice(1)
}

// Mois ayant au moins une opération, plus le mois courant, du plus récent au plus ancien
const availableMonths = computed(() => {
  const months = new Set(transactions.value.map((t) => t.date.slice(0, 7)))
  months.add(currentMonth())
  return [...months].sort().reverse()
})

const periodLabel = computed(() => (period.value === 'all' ? 'Toutes les périodes' : formatMonth(period.value)))

const periodIndex = computed(() => availableMonths.value.indexOf(period.value))
const canGoPrevious = computed(() => period.value !== 'all' && periodIndex.value < availableMonths.value.length - 1)
const canGoNext = computed(() => period.value !== 'all' && periodIndex.value > 0)

const shiftMonth = (direction: -1 | 1) => {
  const next = availableMonths.value[periodIndex.value - direction]
  if (next) period.value = next
}

const periodTransactions = computed(() =>
  period.value === 'all' ? transactions.value : transactions.value.filter((t) => t.date.startsWith(period.value))
)

const sumBySign = (list: IFinanceTransaction[]) =>
  list.reduce(
    (acc, t) => {
      if (t.amount < 0) acc.expenses += -t.amount
      else acc.income += t.amount
      return acc
    },
    { expenses: 0, income: 0 }
  )

const periodStats = computed(() => {
  const { expenses, income } = sumBySign(periodTransactions.value)
  const balance = income - expenses
  return [
    { label: 'Dépenses', value: formatEuro(-expenses), icon: mdiCashMinus, class: '' },
    { label: 'Revenus', value: `+${formatEuro(income)}`, icon: mdiTrayArrowDown, class: 'text-success' },
    {
      label: 'Solde',
      value: `${balance > 0 ? '+' : ''}${formatEuro(balance)}`,
      icon: mdiScaleBalance,
      class: balance < 0 ? 'text-error' : 'text-success'
    }
  ]
})

const colorForSection = (sectionId: number) =>
  sectionColor(sectionsById.value.get(sectionId)?.colorIndex ?? FINANCE_PALETTE_SIZE, isDarkMode.value)

const unclassifiedColor = computed(() => (isDarkMode.value ? UNCLASSIFIED_COLOR.dark : UNCLASSIFIED_COLOR.light))

const summarize = (
  key: string,
  sectionId: number | null,
  name: string,
  color: string,
  colorIndex: number | null,
  lines: IFinanceTransaction[]
) => ({
  key,
  sectionId,
  name,
  color,
  colorIndex,
  count: lines.length,
  ...sumBySign(lines)
})

// Sections dans l'ordre de l'API (position), chacune avec ses totaux toutes périodes confondues
const sectionSummaries = computed<ISectionSummary[]>(() =>
  sections.value.map((section) =>
    summarize(
      `section-${section.id}`,
      section.id,
      section.name,
      colorForSection(section.id),
      section.colorIndex,
      transactions.value.filter((t) => t.sectionId === section.id)
    )
  )
)

const groupColor = (colorIndex: number) => sectionColor(colorIndex, isDarkMode.value)

const groupSummaries = computed<IGroupSummary[]>(() =>
  groups.value.map((group) => {
    const groupSectionIds = new Set(sections.value.filter((s) => s.groupId === group.id).map((s) => s.id))
    const groupSections = sectionSummaries.value.filter((s) => groupSectionIds.has(s.sectionId!))
    return {
      id: group.id,
      name: group.name,
      color: groupColor(group.colorIndex),
      colorIndex: group.colorIndex,
      expenses: groupSections.reduce((acc, s) => acc + s.expenses, 0),
      income: groupSections.reduce((acc, s) => acc + s.income, 0),
      sections: groupSections
    }
  })
)

const ungroupedSummaries = computed(() => {
  const groupedIds = new Set(sections.value.filter((s) => s.groupId !== null).map((s) => s.id))
  return sectionSummaries.value.filter((s) => !groupedIds.has(s.sectionId!))
})

const unclassifiedSummary = computed(() =>
  summarize(
    'unclassified',
    null,
    'Non classé',
    unclassifiedColor.value,
    null,
    transactions.value.filter((t) => !t.sectionId)
  )
)

const otherColor = computed(() => (isDarkMode.value ? OTHER_COLOR.dark : OTHER_COLOR.light))

// Dépenses NETTES par section ou par groupe (revenus/remboursements de la section déduits, comme sur
// les cartes) ; une section ou un groupe net positif n'a pas de part. "Non classé" : dépenses seules
// (ses revenus, salaire etc., ne viennent pas en déduction). Au-delà de la 8e couleur : "Autres" ;
// en vue groupes, les sections sans groupe forment "Sans groupe". "Non classé" en dernier, en gris.
const donutSlices = computed<IDonutSlice[]>(() => {
  const source = chartScope.value === 'period' && period.value !== 'all' ? periodTransactions.value : transactions.value
  const bySection = new Map<number | null, number>()
  source
    .filter((t) => t.sectionId !== null || t.amount < 0)
    .forEach((t) => bySection.set(t.sectionId, (bySection.get(t.sectionId) ?? 0) - t.amount))

  const slices: IDonutSlice[] = []
  let other = 0
  if (chartMode.value === 'groups' && groups.value.length) {
    const byGroup = new Map<number | null, number>()
    sections.value.forEach((section) => {
      const value = bySection.get(section.id) ?? 0
      if (value) byGroup.set(section.groupId, (byGroup.get(section.groupId) ?? 0) + value)
    })
    groups.value.forEach((group) => {
      const value = byGroup.get(group.id) ?? 0
      if (value <= 0) return
      if (group.colorIndex >= FINANCE_PALETTE_SIZE) other += value
      else slices.push({ key: `g-${group.id}`, label: group.name, value, color: groupColor(group.colorIndex) })
    })
    slices.sort((a, b) => b.value - a.value)
    const ungrouped = byGroup.get(null) ?? 0
    if (ungrouped > 0)
      slices.push({ key: 'ungrouped', label: 'Sans groupe', value: ungrouped, color: otherColor.value })
  } else {
    sections.value.forEach((section) => {
      const value = bySection.get(section.id) ?? 0
      if (value <= 0) return
      if (section.colorIndex >= FINANCE_PALETTE_SIZE) other += value
      else slices.push({ key: `s-${section.id}`, label: section.name, value, color: colorForSection(section.id) })
    })
    slices.sort((a, b) => b.value - a.value)
  }
  if (other) slices.push({ key: 'other', label: 'Autres', value: other, color: otherColor.value })
  const unclassified = bySection.get(null) ?? 0
  if (unclassified)
    slices.push({ key: 'unclassified', label: 'Non classé', value: unclassified, color: unclassifiedColor.value })
  return slices
})

const openSection = computed(() =>
  openSectionId.value !== null ? (sectionsById.value.get(openSectionId.value) ?? null) : null
)
const openSectionTransactions = computed(() => transactions.value.filter((t) => t.sectionId === openSectionId.value))

const defaultNewDate = computed(() => {
  const today = new Date().toISOString().slice(0, 10)
  return period.value === 'all' || today.startsWith(period.value) ? today : `${period.value}-01`
})

const openAddDialog = () => {
  editedTransaction.value = null
  isTransactionDialogOpen.value = true
}

const openEditDialog = (transaction: IFinanceTransaction) => {
  editedTransaction.value = transaction
  isTransactionDialogOpen.value = true
}

const onSubmitTransaction = async (payload: {
  date: string
  label: string
  amount: number
  sectionId: number | null
  comment: string
}) => {
  const ok = editedTransaction.value
    ? await updateTransaction(editedTransaction.value.id, payload)
    : await createTransaction(payload)
  if (ok) isTransactionDialogOpen.value = false
}

const confirmDelete = async (transaction: IFinanceTransaction) => {
  if (window.confirm(`Supprimer « ${transaction.label} » (${formatEuro(transaction.amount)}) ?`)) {
    await deleteTransaction(transaction.id)
  }
}

const onDropOnSection = (sectionId: number | null, ids: number[]) => {
  isDragging.value = false
  assignToSection(ids, sectionId)
}

const onDeleteSection = async (id: number) => {
  const section = sectionsById.value.get(id)
  if (section && window.confirm(`Supprimer la section « ${section.name} » ? Ses lignes redeviendront non classées.`)) {
    openSectionId.value = null
    await deleteSection(id)
  }
}

const onDeleteGroup = async (id: number) => {
  const group = groups.value.find((g) => g.id === id)
  if (group && window.confirm(`Supprimer le groupe « ${group.name} » ? Ses sections sont conservées, sans groupe.`)) {
    await deleteGroup(id)
  }
}

const onImport = async (parsed: IParsedBankTransaction[]) => {
  isImporting.value = true
  const ok = await importTransactions(parsed)
  isImporting.value = false
  if (ok) {
    isImportOpen.value = false
    // Bascule sur le mois le plus récent du relevé importé
    const latest = parsed
      .map((t) => t.date)
      .sort()
      .pop()
    if (latest) period.value = latest.slice(0, 7)
  }
}

watch(period, (value) => {
  if (value === 'all') chartScope.value = 'all'
})

onMounted(async () => {
  await load()
  // Par défaut : le mois de la dernière opération connue (ou le mois courant si rien)
  period.value = transactions.value[0]?.date.slice(0, 7) ?? currentMonth()
  loaderStore.hide()
})
</script>

<style scoped>
.finances-page {
  max-width: 1440px;
  margin: 0 auto;
}

.period-btn {
  min-width: 200px;
}
</style>
