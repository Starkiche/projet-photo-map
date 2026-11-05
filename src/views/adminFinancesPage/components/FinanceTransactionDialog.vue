<template>
  <v-dialog :model-value="modelValue" max-width="460" @update:model-value="emit('update:modelValue', $event)">
    <v-card rounded="xl" class="pa-2">
      <v-card-title class="fin-h2 font-weight-bold">
        {{ transaction ? 'Modifier la ligne' : 'Ajouter une ligne' }}
      </v-card-title>
      <v-card-text class="d-flex flex-column ga-4">
        <div class="d-flex ga-2">
          <v-chip
            :prepend-icon="mdiArrowDown"
            :color="kind === 'expense' ? 'error' : undefined"
            :variant="kind === 'expense' ? 'flat' : 'outlined'"
            rounded="pill"
            @click="kind = 'expense'"
          >
            Dépense
          </v-chip>
          <v-chip
            :prepend-icon="mdiArrowUp"
            :color="kind === 'income' ? 'success' : undefined"
            :variant="kind === 'income' ? 'flat' : 'outlined'"
            rounded="pill"
            @click="kind = 'income'"
          >
            Revenu
          </v-chip>
        </div>
        <v-text-field v-model="label" label="Libellé" variant="outlined" density="comfortable" hide-details autofocus />
        <div class="d-flex ga-3">
          <v-text-field v-model="date" label="Date" type="date" variant="outlined" density="comfortable" hide-details />
          <v-text-field
            v-model="amountText"
            label="Montant"
            suffix="€"
            inputmode="decimal"
            variant="outlined"
            density="comfortable"
            hide-details
          />
        </div>
        <v-select
          v-model="sectionId"
          :items="sectionItems"
          item-title="name"
          item-value="id"
          label="Section"
          variant="outlined"
          density="comfortable"
          hide-details
        />
        <v-textarea
          v-model="comment"
          label="Commentaire (optionnel)"
          variant="outlined"
          density="comfortable"
          rows="2"
          auto-grow
          hide-details
          maxlength="1000"
        />
      </v-card-text>
      <v-card-actions>
        <v-spacer />
        <PmBtn variant="text" @click="emit('update:modelValue', false)">Annuler</PmBtn>
        <PmBtn :disabled="!isValid" @click="submit">
          {{ transaction ? 'Enregistrer' : 'Ajouter' }}
        </PmBtn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import { mdiArrowDown, mdiArrowUp } from '@mdi/js'
import { computed, ref, watch } from 'vue'
import { parseFrenchAmount } from '../helpers/parseBankCsv'
import type { IFinanceSection, IFinanceTransaction } from '../interfaces/IFinance'

const props = defineProps<{
  modelValue: boolean
  transaction: IFinanceTransaction | null
  sections: IFinanceSection[]
  defaultDate: string
}>()

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  submit: [payload: { date: string; label: string; amount: number; sectionId: number | null; comment: string }]
}>()

const kind = ref<'expense' | 'income'>('expense')
const label = ref('')
const date = ref('')
const amountText = ref('')
const sectionId = ref<number | null>(null)
const comment = ref('')

// Une ligne ne se classe que dans une section de son mois (les sections sont mensuelles)
const monthSections = computed(() => props.sections.filter((s) => s.month === date.value.slice(0, 7)))
const sectionItems = computed(() => [{ id: null, name: 'Non classé' }, ...monthSections.value])

watch(monthSections, (list) => {
  if (sectionId.value !== null && !list.some((s) => s.id === sectionId.value)) sectionId.value = null
})

const parsedAmount = computed(() => parseFrenchAmount(amountText.value))
const isValid = computed(() => !!label.value.trim() && /^\d{4}-\d{2}-\d{2}$/.test(date.value) && !!parsedAmount.value)

// Le signe est porté par le choix Dépense/Revenu, le montant se saisit toujours en positif.
const submit = () => {
  if (!isValid.value) return
  const absolute = Math.abs(parsedAmount.value!)
  emit('submit', {
    date: date.value,
    label: label.value.trim(),
    amount: kind.value === 'expense' ? -absolute : absolute,
    sectionId: sectionId.value,
    comment: comment.value.trim()
  })
}

watch(
  () => props.modelValue,
  (open) => {
    if (!open) return
    const t = props.transaction
    kind.value = t && t.amount > 0 ? 'income' : 'expense'
    label.value = t?.label ?? ''
    date.value = t?.date ?? props.defaultDate
    amountText.value = t ? String(Math.abs(t.amount)).replace('.', ',') : ''
    sectionId.value = t?.sectionId ?? null
    comment.value = t?.comment ?? ''
  },
  { immediate: true }
)
</script>
