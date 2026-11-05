<template>
  <v-dialog :model-value="modelValue" max-width="760" @update:model-value="emit('update:modelValue', $event)">
    <v-card rounded="xl" class="pa-2">
      <v-card-title class="fin-h2 font-weight-bold">Importer un relevé</v-card-title>
      <v-card-subtitle class="text-wrap">
        Export Excel (.xls) ou CSV depuis l'espace client BNP (« Télécharger mes opérations »)
      </v-card-subtitle>

      <v-card-text class="d-flex flex-column ga-4">
        <v-file-input
          v-model="file"
          accept=".xls,.xlsx,.csv,text/csv"
          label="Relevé (.xls, .xlsx ou .csv)"
          :prepend-icon="''"
          :prepend-inner-icon="mdiFileDelimitedOutline"
          variant="outlined"
          density="comfortable"
          hide-details
          @update:model-value="onFileChange"
        />

        <template v-if="result">
          <v-alert v-if="!result.mapping" type="warning" variant="tonal" density="compact">
            Colonnes non reconnues automatiquement — indique-les ci-dessous.
          </v-alert>

          <!-- Mapping des colonnes, pré-rempli par la détection automatique, corrigeable -->
          <div class="d-flex flex-wrap ga-3">
            <v-select
              v-model="mapping.dateColumn"
              :items="columnItems"
              label="Date"
              density="compact"
              variant="outlined"
              hide-details
              class="mapping-select"
            />
            <v-select
              v-model="mapping.labelColumn"
              :items="columnItems"
              label="Libellé"
              density="compact"
              variant="outlined"
              hide-details
              class="mapping-select"
            />
            <v-select
              v-model="mapping.amountColumn"
              :items="optionalColumnItems"
              label="Montant (signé)"
              density="compact"
              variant="outlined"
              hide-details
              class="mapping-select"
            />
            <template v-if="mapping.amountColumn === null">
              <v-select
                v-model="mapping.debitColumn"
                :items="optionalColumnItems"
                label="Débit"
                density="compact"
                variant="outlined"
                hide-details
                class="mapping-select"
              />
              <v-select
                v-model="mapping.creditColumn"
                :items="optionalColumnItems"
                label="Crédit"
                density="compact"
                variant="outlined"
                hide-details
                class="mapping-select"
              />
            </template>
          </div>

          <div class="d-flex flex-wrap ga-4 fin-text">
            <span
              ><strong>{{ result.transactions.length }}</strong> opérations détectées</span
            >
            <span v-if="dateRange">du {{ dateRange }}</span>
            <span class="text-error">{{ formatEuro(totals.expenses) }}</span>
            <span class="text-success">+{{ formatEuro(totals.income) }}</span>
            <span v-if="result.ignoredLines" class="text-medium-emphasis"
              >{{ result.ignoredLines }} ligne(s) ignorée(s)</span
            >
          </div>

          <v-table density="compact" class="preview-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Libellé</th>
                <th class="text-right">Montant</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="t in result.transactions.slice(0, 6)" :key="t.hash">
                <td class="text-no-wrap">{{ t.date }}</td>
                <td class="preview-label">{{ t.label }}</td>
                <td class="text-right text-no-wrap" :class="t.amount < 0 ? 'text-error' : 'text-success'">
                  {{ formatEuro(t.amount) }}
                </td>
              </tr>
            </tbody>
          </v-table>
          <span class="fin-small text-medium-emphasis">
            Les lignes déjà importées (même date, libellé et montant) sont ignorées : tu peux réimporter un relevé qui
            chevauche le précédent.
          </span>
        </template>
      </v-card-text>

      <v-card-actions>
        <v-spacer />
        <v-btn variant="text" @click="emit('update:modelValue', false)">Annuler</v-btn>
        <v-btn
          color="primary"
          variant="flat"
          rounded="pill"
          :loading="isImporting"
          :disabled="!result?.transactions.length"
          @click="submit"
        >
          Importer {{ result?.transactions.length ?? '' }} opérations
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import { mdiFileDelimitedOutline } from '@mdi/js'
import { computed, ref, watch } from 'vue'
import { formatEuro } from '../helpers/financePalette'
import { decodeCsvBuffer, parseBankCsv, parseBankRows } from '../helpers/parseBankCsv'
import { isSpreadsheetFile, readSpreadsheetRows } from '../helpers/parseBankSpreadsheet'
import type { IBankCsvMapping, IBankCsvParseResult, IParsedBankTransaction } from '../interfaces/IFinance'

const props = defineProps<{ modelValue: boolean; isImporting: boolean }>()
const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  import: [transactions: IParsedBankTransaction[]]
}>()

const EMPTY_MAPPING: IBankCsvMapping = {
  dateColumn: 0,
  labelColumn: 1,
  amountColumn: 2,
  debitColumn: null,
  creditColumn: null
}

const file = ref<File | File[] | null>(null)
// Source brute conservée pour re-parser quand on corrige le mapping des colonnes
const csvText = ref('')
const spreadsheetRows = ref<string[][] | null>(null)
const result = ref<IBankCsvParseResult | null>(null)
const mapping = ref<IBankCsvMapping>({ ...EMPTY_MAPPING })

const columnItems = computed(() =>
  (result.value?.columns ?? []).map((name, index) => ({ title: name || `Colonne ${index + 1}`, value: index }))
)
const optionalColumnItems = computed(() => [{ title: '—', value: null }, ...columnItems.value])

const totals = computed(() =>
  (result.value?.transactions ?? []).reduce(
    (acc, t) => {
      if (t.amount < 0) acc.expenses += t.amount
      else acc.income += t.amount
      return acc
    },
    { expenses: 0, income: 0 }
  )
)

const dateRange = computed(() => {
  const dates = (result.value?.transactions ?? []).map((t) => t.date).sort()
  if (!dates.length) return ''
  const fmt = (iso: string) => iso.split('-').reverse().join('/')
  return `${fmt(dates[0]!)} au ${fmt(dates[dates.length - 1]!)}`
})

const onFileChange = async () => {
  const selected = Array.isArray(file.value) ? file.value[0] : file.value
  if (!selected) {
    result.value = null
    return
  }
  const buffer = await selected.arrayBuffer()
  if (isSpreadsheetFile(selected)) {
    csvText.value = ''
    spreadsheetRows.value = await readSpreadsheetRows(buffer)
  } else {
    spreadsheetRows.value = null
    csvText.value = decodeCsvBuffer(buffer)
  }
  result.value = reparse()
  mapping.value = { ...(result.value.mapping ?? EMPTY_MAPPING) }
}

// Correction manuelle du mapping : on re-parse avec les colonnes choisies.
watch(
  mapping,
  (value) => {
    if ((!csvText.value && !spreadsheetRows.value) || !result.value) return
    const current = result.value.mapping
    if (current && JSON.stringify(current) === JSON.stringify(value)) return
    result.value = reparse({ ...value })
  },
  { deep: true }
)

const reparse = (mappingOverride?: IBankCsvMapping) =>
  spreadsheetRows.value
    ? parseBankRows(spreadsheetRows.value, mappingOverride)
    : parseBankCsv(csvText.value, mappingOverride)

const submit = () => {
  if (result.value?.transactions.length) emit('import', result.value.transactions)
}

watch(
  () => props.modelValue,
  (open) => {
    if (open) {
      file.value = null
      csvText.value = ''
      spreadsheetRows.value = null
      result.value = null
    }
  }
)
</script>

<style scoped>
.mapping-select {
  min-width: 150px;
  max-width: 200px;
}

.preview-table {
  border: 1px solid rgba(var(--v-theme-on-surface), var(--pm-alpha-12));
  border-radius: var(--pm-radius-sm);
}

.preview-label {
  max-width: 460px;
  overflow-wrap: anywhere;
  white-space: normal;
  line-height: 1.35;
  padding-top: 8px !important;
  padding-bottom: 8px !important;
}
</style>
