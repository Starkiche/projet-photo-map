<template>
  <v-dialog
    :model-value="modelValue"
    max-width="720"
    scrollable
    @update:model-value="emit('update:modelValue', $event)"
  >
    <v-card rounded="xl" class="pa-2">
      <v-card-title class="d-flex align-center ga-2">
        <span class="fin-h2 font-weight-bold flex-grow-1">Frais fixes</span>
        <PmIconBtn :icon="mdiClose" label="Fermer" @click="emit('update:modelValue', false)" />
      </v-card-title>
      <v-card-subtitle class="fin-small text-wrap">
        <template v-if="recap.months.length">
          D'après les sections « frais fixes » · {{ periodLabel }} · jour où chaque opération arrive sur le compte
        </template>
        <template v-else>D'après les sections « frais fixes »</template>
      </v-card-subtitle>

      <v-card-text class="d-flex flex-column ga-4">
        <!-- Aucune section frais fixes -->
        <div v-if="!recap.months.length" class="fin-text text-medium-emphasis text-center py-8">
          Aucune opération classée en frais fixes pour l'instant. Le récap prend les sections dont le nom, ou celui de
          leur groupe, contient « fixe » (ex : groupe « Frais fixes »).
        </div>

        <template v-else>
          <!-- Moyennes mensuelles -->
          <div class="d-flex flex-wrap ga-3">
            <div v-for="stat in stats" :key="stat.label" class="stat-tile rounded-lg pa-3 flex-grow-1">
              <div class="fin-small text-medium-emphasis">{{ stat.label }}</div>
              <div class="fin-h3 font-weight-bold" :class="stat.class">{{ stat.value }}</div>
            </div>
          </div>

          <!-- Dépenses, dans l'ordre du mois -->
          <div>
            <div class="section-title fin-small font-weight-bold text-uppercase text-medium-emphasis mb-2">
              Prélèvements et paiements · par jour du mois
            </div>
            <div class="d-flex flex-column ga-2">
              <div v-for="item in recap.charges" :key="item.key" class="charge-row rounded-lg pa-2 pr-3">
                <div class="day-badge" :title="`Jours observés : ${item.days.join(', ')}`">
                  <span class="day-badge__label">{{ dayLabel(item.days) }}</span>
                  <span class="day-badge__month">du mois</span>
                </div>
                <div class="flex-grow-1 min-w-0">
                  <div class="text-truncate" :class="item.isAlias ? 'label-alias' : 'font-weight-medium'">
                    {{ item.name }}
                  </div>
                  <div class="fin-small text-medium-emphasis">{{ regularity(item) }} · {{ item.sectionName }}</div>
                </div>
                <div class="d-flex flex-column align-end flex-shrink-0">
                  <span class="fin-text font-weight-bold text-no-wrap">{{ formatEuro(item.amount) }}</span>
                  <span v-if="statusOf(item)" class="fin-small text-no-wrap" :class="statusOf(item)!.class">
                    <v-icon :icon="statusOf(item)!.icon" size="12" class="mr-1" />{{ statusOf(item)!.label }}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <!-- Rentrées liées (participation au loyer, remboursements…) -->
          <div v-if="recap.incomes.length">
            <div class="section-title fin-small font-weight-bold text-uppercase text-medium-emphasis mb-2">
              Rentrées liées
            </div>
            <div class="d-flex flex-column ga-2">
              <div v-for="item in recap.incomes" :key="item.key" class="charge-row rounded-lg pa-2 pr-3">
                <div class="day-badge day-badge--income">
                  <span class="day-badge__label">{{ dayLabel(item.days) }}</span>
                  <span class="day-badge__month">du mois</span>
                </div>
                <div class="flex-grow-1 min-w-0">
                  <div class="text-truncate" :class="item.isAlias ? 'label-alias' : 'font-weight-medium'">
                    {{ item.name }}
                  </div>
                  <div class="fin-small text-medium-emphasis">{{ regularity(item) }} · {{ item.sectionName }}</div>
                </div>
                <span class="fin-text font-weight-bold text-no-wrap text-success">+{{ formatEuro(item.amount) }}</span>
              </div>
            </div>
          </div>
        </template>
      </v-card-text>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import { mdiCalendarClock, mdiCheck, mdiClose } from '@mdi/js'
import { computed } from 'vue'
import { buildFixedCharges, type IFixedCharge } from '../helpers/financeFixedCharges'
import { formatEuro } from '../helpers/financePalette'
import type { IFinanceAlias, IFinanceGroup, IFinanceSection, IFinanceTransaction } from '../interfaces/IFinance'

const props = defineProps<{
  modelValue: boolean
  transactions: IFinanceTransaction[]
  sections: IFinanceSection[]
  groups: IFinanceGroup[]
  aliases: IFinanceAlias[]
}>()

const emit = defineEmits<{ 'update:modelValue': [value: boolean] }>()

const localIso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const today = localIso(new Date())
const currentMonth = today.slice(0, 7)

const recap = computed(() => buildFixedCharges(props.transactions, props.sections, props.groups, props.aliases, today))

const formatMonth = (month: string, style: 'long' | 'short' = 'long') => {
  const [year, m] = month.split('-').map(Number)
  return new Date(year!, m! - 1, 1).toLocaleDateString('fr-FR', { month: style, year: 'numeric' })
}

const periodLabel = computed(() => {
  const { months } = recap.value
  if (months.length === 1) return formatMonth(months[0]!)
  return `${formatMonth(months[0]!, 'short')} – ${formatMonth(months[months.length - 1]!, 'short')} (${months.length} mois)`
})

const stats = computed(() => {
  const { monthlyExpenses, monthlyIncomes, months } = recap.value
  const average = months.length > 1 ? ' en moyenne' : ''
  const list = [{ label: `Par mois${average}`, value: formatEuro(-monthlyExpenses), class: '' }]
  if (monthlyIncomes > 0) {
    const rest = monthlyExpenses - monthlyIncomes
    list.push(
      { label: 'Rentrées liées', value: `+${formatEuro(monthlyIncomes)}`, class: 'text-success' },
      { label: 'Reste à ta charge', value: formatEuro(-rest), class: rest > 0 ? 'text-error' : 'text-success' }
    )
  }
  return list
})

const dayLabel = (days: number[]) => {
  const min = days[0]!
  const max = days[days.length - 1]!
  const label = (day: number) => (day === 1 ? '1er' : String(day))
  return min === max ? label(min) : `${label(min)}–${max}`
}

const regularity = (item: IFixedCharge) => {
  const total = recap.value.months.length
  if (item.perMonth > 1) return `${Math.round(item.perMonth)} fois par mois`
  if (item.monthsSeen === total) return total > 1 ? 'Chaque mois' : 'Ce mois-ci'
  if (item.monthsSeen === 1) return `Seulement en ${formatMonth(item.occurrences[0]!.date.slice(0, 7))}`
  return `${item.monthsSeen} mois sur ${total}`
}

const shortDate = (iso: string) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })

// Où en est le prélèvement ce mois-ci : déjà passé (date), ou prochaine échéance estimée
const statusOf = (item: IFixedCharge) => {
  const thisMonth = item.occurrences.filter((t) => t.date.startsWith(currentMonth))
  if (thisMonth.length) {
    return {
      label: `Passé le ${shortDate(thisMonth[thisMonth.length - 1]!.date)}`,
      icon: mdiCheck,
      class: 'text-medium-emphasis'
    }
  }
  if (item.nextDate)
    return { label: `Prévu ~ ${shortDate(item.nextDate)}`, icon: mdiCalendarClock, class: 'text-primaryText' }
  return null
}
</script>

<style scoped>
.stat-tile {
  min-width: 150px;
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-4));
}

.charge-row {
  display: flex;
  align-items: center;
  gap: 12px;
  border: 1px solid rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
}

.day-badge {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 56px;
  height: 48px;
  border-radius: var(--pm-radius-md);
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
  color: rgb(var(--v-theme-primaryText));
}

.day-badge--income {
  background: rgba(var(--v-theme-success), var(--pm-alpha-12));
  color: rgb(var(--v-theme-success));
}

.day-badge__label {
  font-weight: 800;
  font-size: var(--pm-text-lg);
  line-height: 1.1;
}

.day-badge__month {
  font-size: 0.62rem;
  opacity: var(--pm-alpha-75);
}

.min-w-0 {
  min-width: 0;
}
</style>
