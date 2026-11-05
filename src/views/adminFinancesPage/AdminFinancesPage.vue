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
        <!-- Annule la dernière modification (classement, suppression, renommage…) ; aussi Ctrl+Z -->
        <v-tooltip location="bottom" :disabled="!lastChangeLabel">
          <template #activator="{ props: tooltipProps }">
            <span v-bind="tooltipProps">
              <v-btn
                :prepend-icon="mdiUndo"
                variant="text"
                rounded="pill"
                :disabled="!lastChangeLabel"
                :loading="isUndoing"
                @click="undoLast"
              >
                Annuler
              </v-btn>
            </span>
          </template>
          Annuler : {{ lastChangeLabel }} (Ctrl+Z)
        </v-tooltip>
        <v-btn :prepend-icon="mdiCalendarClock" variant="text" rounded="pill" @click="isFixedChargesOpen = true">
          Frais fixes
        </v-btn>
        <v-btn :prepend-icon="mdiStorefrontOutline" variant="text" rounded="pill" @click="openAliasesDialog(null)">
          Commerces
        </v-btn>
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
            :class="{ 'text-medium-emphasis': !monthsWithData.has(month) }"
            :subtitle="monthsWithData.has(month) ? undefined : 'Aucune opération'"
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

      <!-- Note libre du mois (remarques perso), enregistrée automatiquement -->
      <v-row justify="center" class="mb-2">
        <v-col cols="12" lg="10" xl="8">
          <FinanceNoteCard :month="period" :format-month="formatMonth" />
        </v-col>
      </v-row>

      <!-- Répartition des dépenses : pleine rangée, centrée, sous les chiffres clés -->
      <v-row justify="center" class="mb-2">
        <v-col cols="12" lg="10" xl="8">
          <v-card rounded="xl" flat border class="pa-4 pa-md-6">
            <div class="fin-h3 font-weight-bold text-center">Répartition des dépenses · {{ periodLabel }}</div>
            <div v-if="period === 'all'" class="fin-small text-medium-emphasis text-center mt-1">
              Sections et groupes de même nom additionnés d'un mois à l'autre
            </div>
            <div class="d-flex flex-wrap align-center justify-center ga-4 mt-2 mb-5">
              <div v-if="chartGroups.length" class="d-flex ga-1">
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
              :alias-for="aliasFor"
              @assign="assignToSection"
              @alias="(t) => openAliasesDialog(t.label)"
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
            <div class="d-flex align-center justify-space-between ga-2 mb-1">
              <div class="fin-h3 font-weight-bold">
                Sections<template v-if="period !== 'all'"> · {{ periodLabel }}</template>
              </div>
              <!-- Reprise des sections/groupes d'un autre mois (vides) dans le mois affiché -->
              <v-menu v-if="period !== 'all' && copySourceMonths.length && hasMonthSections">
                <template #activator="{ props: menuProps }">
                  <v-btn
                    v-bind="menuProps"
                    :prepend-icon="mdiContentCopy"
                    size="small"
                    variant="text"
                    rounded="pill"
                    :loading="isCopying"
                  >
                    Reprendre
                  </v-btn>
                </template>
                <v-list density="compact">
                  <v-list-subheader>Reprendre les sections de…</v-list-subheader>
                  <v-list-item
                    v-for="month in copySourceMonths"
                    :key="month"
                    :title="formatMonth(month)"
                    @click="onCopyMonth(month)"
                  />
                </v-list>
              </v-menu>
            </div>

            <!-- Toutes les périodes : les sections sont mensuelles, il faut choisir un mois -->
            <div v-if="period === 'all'" class="fin-text text-medium-emphasis py-6 text-center">
              Les sections et les groupes sont propres à chaque mois. Choisis un mois pour les voir et classer ses
              opérations.
            </div>

            <template v-else>
              <div class="fin-small text-medium-emphasis mb-3">
                Totaux du mois · poignée ⋮ pour réordonner ou changer de groupe
              </div>

              <!-- Mois sans aucune section : proposer de reprendre celles du dernier mois qui en a -->
              <div v-if="!hasMonthSections && suggestedSourceMonth" class="copy-empty rounded-lg pa-4 mb-3 text-center">
                <div class="fin-text mb-3">Aucune section pour {{ periodLabel.toLowerCase() }}.</div>
                <v-btn
                  :prepend-icon="mdiContentCopy"
                  color="primary"
                  variant="tonal"
                  rounded="pill"
                  :loading="isCopying"
                  @click="onCopyMonth(suggestedSourceMonth)"
                >
                  Reprendre celles de {{ formatMonth(suggestedSourceMonth).toLowerCase() }}
                </v-btn>
                <div class="fin-small text-medium-emphasis mt-2">
                  Mêmes sections et groupes, sans les dépenses. Ou crée-en de nouvelles ci-dessous.
                </div>
              </div>

              <FinanceSectionsPanel
                :groups="groupSummaries"
                :ungrouped="ungroupedSummaries"
                :unclassified="unclassifiedSummary"
                :is-dragging="isDragging"
                @create-section="(name) => createSection(name, period)"
                @create-group="(name) => createGroup(name, period)"
                @rename-group="renameGroup"
                @group-color="setGroupColor"
                @section-color="setSectionColor"
                @delete-group="onDeleteGroup"
                @layout="saveLayout"
                @drop="onDropOnSection"
                @open="openSectionId = $event"
              />
            </template>
          </v-card>
        </v-col>
      </v-row>
    </template>

    <FinanceFixedChargesDialog
      v-model="isFixedChargesOpen"
      :transactions="transactions"
      :sections="sections"
      :groups="groups"
      :aliases="aliases"
    />
    <FinanceAliasesDialog
      v-model="isAliasesOpen"
      :aliases="aliases"
      :transactions="transactions"
      :source-label="aliasSourceLabel"
      @create="createAlias"
      @update="updateAlias"
      @delete="deleteAlias"
    />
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
      :alias-for="aliasFor"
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
  mdiCalendarClock,
  mdiChevronDown,
  mdiChevronLeft,
  mdiChevronRight,
  mdiContentCopy,
  mdiPlus,
  mdiScaleBalance,
  mdiStorefrontOutline,
  mdiTrayArrowDown,
  mdiTrayArrowUp,
  mdiUndo,
  mdiWalletOutline,
  mdiCashMinus
} from '@mdi/js'
import { storeToRefs } from 'pinia'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import './finance.css'
import { useRouter } from 'vue-router'
import FinanceAliasesDialog from './components/FinanceAliasesDialog.vue'
import FinanceDonutChart from './components/FinanceDonutChart.vue'
import FinanceFixedChargesDialog from './components/FinanceFixedChargesDialog.vue'
import FinanceImportDialog from './components/FinanceImportDialog.vue'
import FinanceNoteCard from './components/FinanceNoteCard.vue'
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
import { findAlias } from './helpers/financeAliases'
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
  aliases,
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
  copyMonth,
  createAlias,
  updateAlias,
  deleteAlias,
  saveLayout,
  lastChangeLabel,
  isUndoing,
  undoLast
} = useFinance()

const CHART_MODES = [
  { value: 'sections', label: 'Sections' },
  { value: 'groups', label: 'Groupes' }
] as const

// 'all' ou 'YYYY-MM'
const period = ref<string>('all')
const chartMode = ref<'sections' | 'groups'>('sections')
const isDragging = ref(false)
const isImportOpen = ref(false)
const isImporting = ref(false)
const isTransactionDialogOpen = ref(false)
const editedTransaction = ref<IFinanceTransaction | null>(null)
const openSectionId = ref<number | null>(null)
const isAliasesOpen = ref(false)
const isFixedChargesOpen = ref(false)
const aliasSourceLabel = ref<string | null>(null)

// Vrai nom du commerce de chaque libellé, calculé une fois par libellé distinct (beaucoup de lignes
// partagent le même) et recalculé quand les correspondances ou les opérations changent
const aliasByLabel = computed(() => {
  const map = new Map<string, string | null>()
  for (const t of transactions.value) {
    if (!map.has(t.label)) map.set(t.label, findAlias(t.label, aliases.value)?.alias ?? null)
  }
  return map
})
const aliasFor = (label: string) => aliasByLabel.value.get(label) ?? null

const openAliasesDialog = (label: string | null) => {
  aliasSourceLabel.value = label
  isAliasesOpen.value = true
}

const currentMonth = () => new Date().toISOString().slice(0, 7)

const formatMonth = (month: string) => {
  const [year, m] = month.split('-').map(Number)
  const label = new Date(year!, m! - 1, 1).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })
  return label.charAt(0).toUpperCase() + label.slice(1)
}

// Décale un mois 'YYYY-MM' de delta mois
const addMonths = (month: string, delta: number) => {
  const [year, m] = month.split('-').map(Number)
  const d = new Date(year!, m! - 1 + delta, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

// Tous les mois du calendrier, même vides (pour préparer un mois ou y ajouter des lignes) : de 12 mois
// avant le premier mois connu jusqu'au mois suivant le dernier (ou le mois courant), du plus récent au
// plus ancien.
const availableMonths = computed(() => {
  const known = [
    ...transactions.value.map((t) => t.date.slice(0, 7)),
    ...sections.value.map((s) => s.month),
    currentMonth()
  ].sort()
  const first = addMonths(known[0]!, -12)
  const last = addMonths(known[known.length - 1]!, 1)
  const months: string[] = []
  for (let month = last; month >= first; month = addMonths(month, -1)) months.push(month)
  return months
})

// Mois ayant au moins une opération (repérés dans le menu)
const monthsWithData = computed(() => new Set(transactions.value.map((t) => t.date.slice(0, 7))))

// Sections et groupes du mois affiché (ils sont propres à chaque mois ; aucun en "Toutes les périodes")
const monthSections = computed(() => sections.value.filter((s) => s.month === period.value))
const monthGroups = computed(() => groups.value.filter((g) => g.month === period.value))
const hasMonthSections = computed(() => monthSections.value.length > 0 || monthGroups.value.length > 0)

// Mois dont on peut reprendre les sections : ceux qui en ont, hors mois affiché, du plus récent au plus
// ancien. Suggestion par défaut : le plus récent avant le mois affiché (sinon le plus récent tout court).
const copySourceMonths = computed(() =>
  [...new Set([...sections.value.map((s) => s.month), ...groups.value.map((g) => g.month)])]
    .filter((month) => month !== period.value)
    .sort()
    .reverse()
)
const suggestedSourceMonth = computed(
  () => copySourceMonths.value.find((month) => month < period.value) ?? copySourceMonths.value[0] ?? null
)

const isCopying = ref(false)
const onCopyMonth = async (from: string) => {
  isCopying.value = true
  await copyMonth(from, period.value)
  isCopying.value = false
}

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

// Sections du mois dans l'ordre de l'API (position), chacune avec ses totaux
const sectionSummaries = computed<ISectionSummary[]>(() =>
  monthSections.value.map((section) =>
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
  monthGroups.value.map((group) => {
    const groupSectionIds = new Set(monthSections.value.filter((s) => s.groupId === group.id).map((s) => s.id))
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
  const groupedIds = new Set(monthSections.value.filter((s) => s.groupId !== null).map((s) => s.id))
  return sectionSummaries.value.filter((s) => !groupedIds.has(s.sectionId!))
})

const unclassifiedSummary = computed(() =>
  summarize(
    'unclassified',
    null,
    'Non classé',
    unclassifiedColor.value,
    null,
    periodTransactions.value.filter((t) => !t.sectionId)
  )
)

const otherColor = computed(() => (isDarkMode.value ? OTHER_COLOR.dark : OTHER_COLOR.light))

// Dépenses NETTES par section ou par groupe (revenus/remboursements de la section déduits, comme sur
// les cartes) ; une section ou un groupe net positif n'a pas de part. "Non classé" : dépenses seules
// (ses revenus, salaire etc., ne viennent pas en déduction). Au-delà de la 8e couleur : "Autres" ;
// en vue groupes, les sections sans groupe forment "Sans groupe". "Non classé" en dernier, en gris.
// Sur un mois : ses sections et groupes. Sur "Toutes les périodes" : sections (et groupes) de même nom
// additionnés d'un mois à l'autre, avec la couleur du mois le plus récent.
const chartSections = computed(() => (period.value === 'all' ? sections.value : monthSections.value))
const chartGroups = computed(() => (period.value === 'all' ? groups.value : monthGroups.value))

const donutSlices = computed<IDonutSlice[]>(() => {
  const bySection = new Map<number | null, number>()
  periodTransactions.value
    .filter((t) => t.sectionId !== null || t.amount < 0)
    .forEach((t) => bySection.set(t.sectionId, (bySection.get(t.sectionId) ?? 0) - t.amount))

  // Cumul par nom (sections/groupes triés par mois croissant : le plus récent fixe la couleur)
  const byName = new Map<string, { value: number; colorIndex: number; color: string }>()
  const add = (name: string, value: number, colorIndex: number, color: string) => {
    const entry = byName.get(name)
    byName.set(name, { value: (entry?.value ?? 0) + value, colorIndex, color })
  }

  const slices: IDonutSlice[] = []
  let other = 0
  if (chartMode.value === 'groups' && chartGroups.value.length) {
    const byGroup = new Map<number | null, number>()
    chartSections.value.forEach((section) => {
      const value = bySection.get(section.id) ?? 0
      if (value) byGroup.set(section.groupId, (byGroup.get(section.groupId) ?? 0) + value)
    })
    chartGroups.value.forEach((group) =>
      add(group.name, byGroup.get(group.id) ?? 0, group.colorIndex, groupColor(group.colorIndex))
    )
    const ungrouped = byGroup.get(null) ?? 0
    byName.forEach(({ value, colorIndex, color }, name) => {
      if (value <= 0) return
      if (colorIndex >= FINANCE_PALETTE_SIZE) other += value
      else slices.push({ key: `g-${name}`, label: name, value, color })
    })
    slices.sort((a, b) => b.value - a.value)
    if (ungrouped > 0)
      slices.push({ key: 'ungrouped', label: 'Sans groupe', value: ungrouped, color: otherColor.value })
  } else {
    chartSections.value.forEach((section) =>
      add(section.name, bySection.get(section.id) ?? 0, section.colorIndex, colorForSection(section.id))
    )
    byName.forEach(({ value, colorIndex, color }, name) => {
      if (value <= 0) return
      if (colorIndex >= FINANCE_PALETTE_SIZE) other += value
      else slices.push({ key: `s-${name}`, label: name, value, color })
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

// Ctrl+Z (Cmd+Z sur Mac) annule la dernière modification, sauf pendant une saisie : le champ garde
// alors son propre retour arrière
const onUndoShortcut = (event: KeyboardEvent) => {
  if (!(event.ctrlKey || event.metaKey) || event.shiftKey || event.key.toLowerCase() !== 'z') return
  const target = event.target as HTMLElement | null
  if (target && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))) return
  event.preventDefault()
  undoLast()
}

onBeforeUnmount(() => window.removeEventListener('keydown', onUndoShortcut))

onMounted(async () => {
  window.addEventListener('keydown', onUndoShortcut)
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

.copy-empty {
  border: 1px dashed rgba(var(--v-theme-on-surface), var(--pm-alpha-18));
}

.period-btn {
  min-width: 200px;
}
</style>
