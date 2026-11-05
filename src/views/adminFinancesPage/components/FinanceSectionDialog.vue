<template>
  <v-dialog :model-value="!!section" max-width="720" scrollable @update:model-value="!$event && emit('close')">
    <v-card v-if="section" rounded="xl">
      <div class="section-header pa-5 d-flex align-center ga-3" :style="{ '--section-color': color }">
        <FinanceColorPicker :color-index="section.colorIndex" @select="emit('color', section.id, $event)">
          <template #activator="{ props: pickerProps }">
            <v-avatar v-bind="pickerProps" :color="color" class="color-avatar" title="Changer la couleur" size="44">
              <v-icon :icon="mdiFolderOutline" color="white" />
            </v-avatar>
          </template>
        </FinanceColorPicker>
        <div class="flex-grow-1 overflow-hidden">
          <v-text-field
            v-if="isRenaming"
            v-model="newName"
            density="compact"
            variant="outlined"
            hide-details
            autofocus
            @keyup.enter="submitRename"
            @keyup.esc="isRenaming = false"
            @blur="submitRename"
          />
          <div v-else class="fin-h2 font-weight-bold text-truncate">{{ section.name }}</div>
          <div class="fin-text text-medium-emphasis">
            {{ transactions.length }} ligne{{ transactions.length > 1 ? 's' : '' }}
            <template v-if="dateRange"> · {{ dateRange }}</template>
          </div>
        </div>
        <v-menu>
          <template #activator="{ props: menuProps }">
            <v-btn v-bind="menuProps" :icon="mdiDotsVertical" variant="text" size="small" />
          </template>
          <v-list density="compact">
            <v-list-item :prepend-icon="mdiPencil" title="Renommer" @click="startRename" />
            <v-list-item
              :prepend-icon="mdiDeleteOutline"
              base-color="error"
              title="Supprimer la section"
              @click="emit('delete', section.id)"
            />
          </v-list>
        </v-menu>
        <v-btn :icon="mdiClose" variant="text" size="small" @click="emit('close')" />
      </div>

      <!-- Totaux de la section, toutes périodes confondues -->
      <div class="d-flex ga-3 px-5 pb-4">
        <div class="stat-box flex-grow-1 pa-3 rounded-lg">
          <div class="fin-small text-medium-emphasis">Dépenses</div>
          <div class="fin-h2 font-weight-bold">{{ formatEuro(totals.expenses) }}</div>
        </div>
        <div v-if="totals.income" class="stat-box flex-grow-1 pa-3 rounded-lg">
          <div class="fin-small text-medium-emphasis">Revenus / remboursements</div>
          <div class="fin-h2 font-weight-bold text-success">+{{ formatEuro(totals.income) }}</div>
        </div>
        <div v-if="totals.income" class="stat-box flex-grow-1 pa-3 rounded-lg">
          <div class="fin-small text-medium-emphasis">Coût net</div>
          <div class="fin-h2 font-weight-bold">{{ formatEuro(totals.expenses + totals.income) }}</div>
        </div>
      </div>

      <v-divider />
      <v-card-text class="pa-0">
        <v-table density="compact">
          <tbody>
            <tr v-for="t in transactions" :key="t.id">
              <td class="text-no-wrap text-medium-emphasis">{{ t.date.split('-').reverse().join('/') }}</td>
              <td class="label-cell">
                <template v-if="aliasFor(t.label)">
                  <span class="label-alias">{{ aliasFor(t.label) }}</span>
                  <FinanceOriginalLabel :label="t.label" />
                </template>
                <template v-else>{{ t.label }}</template>
                <div v-if="t.comment" class="row-comment mt-1">{{ t.comment }}</div>
              </td>
              <td
                class="text-right font-weight-bold text-no-wrap"
                :class="t.amount < 0 ? 'text-error' : 'text-success'"
              >
                {{ t.amount > 0 ? '+' : '' }}{{ formatEuro(t.amount) }}
              </td>
              <td class="text-right">
                <v-btn
                  :icon="mdiTagRemoveOutline"
                  size="x-small"
                  variant="text"
                  title="Retirer de la section"
                  @click="emit('unassign', t.id)"
                />
              </td>
            </tr>
            <tr v-if="!transactions.length">
              <td colspan="4" class="text-center text-medium-emphasis py-8">
                Section vide — glisse des lignes du tableau principal sur sa carte.
              </td>
            </tr>
          </tbody>
        </v-table>
      </v-card-text>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import { mdiClose, mdiDeleteOutline, mdiDotsVertical, mdiFolderOutline, mdiPencil, mdiTagRemoveOutline } from '@mdi/js'
import { computed, ref } from 'vue'
import { formatEuro } from '../helpers/financePalette'
import type { IFinanceSection, IFinanceTransaction } from '../interfaces/IFinance'
import FinanceColorPicker from './FinanceColorPicker.vue'
import FinanceOriginalLabel from './FinanceOriginalLabel.vue'

const props = defineProps<{
  section: IFinanceSection | null
  transactions: IFinanceTransaction[]
  color: string
  aliasFor: (label: string) => string | null
}>()

const emit = defineEmits<{
  close: []
  rename: [id: number, name: string]
  delete: [id: number]
  unassign: [transactionId: number]
  color: [id: number, colorIndex: number]
}>()

const isRenaming = ref(false)
const newName = ref('')

const totals = computed(() =>
  props.transactions.reduce(
    (acc, t) => {
      if (t.amount < 0) acc.expenses += t.amount
      else acc.income += t.amount
      return acc
    },
    { expenses: 0, income: 0 }
  )
)

const dateRange = computed(() => {
  const dates = props.transactions.map((t) => t.date).sort()
  if (!dates.length) return ''
  const fmt = (iso: string) => iso.split('-').reverse().join('/')
  return dates[0] === dates[dates.length - 1]
    ? fmt(dates[0]!)
    : `du ${fmt(dates[0]!)} au ${fmt(dates[dates.length - 1]!)}`
})

const startRename = () => {
  newName.value = props.section?.name ?? ''
  isRenaming.value = true
}

const submitRename = () => {
  if (!isRenaming.value) return
  isRenaming.value = false
  if (props.section && newName.value.trim() && newName.value.trim() !== props.section.name) {
    emit('rename', props.section.id, newName.value.trim())
  }
}
</script>

<style scoped>
.section-header {
  border-top: 4px solid var(--section-color);
}

.row-comment {
  font-size: var(--pm-text-sm);
  font-style: italic;
  opacity: var(--pm-alpha-75);
}

.color-avatar {
  cursor: pointer;
}

.stat-box {
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-4));
}

.label-cell {
  max-width: 420px;
  overflow-wrap: anywhere;
  white-space: normal;
  line-height: 1.35;
  padding-top: 8px !important;
  padding-bottom: 8px !important;
}
</style>
