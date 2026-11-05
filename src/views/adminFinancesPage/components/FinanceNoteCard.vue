<template>
  <v-card rounded="xl" flat border class="pa-4 pa-md-5">
    <div class="d-flex align-center ga-2 mb-2">
      <v-icon :icon="mdiNoteEditOutline" size="20" class="text-medium-emphasis" />
      <span class="fin-h3 font-weight-bold flex-grow-1">
        Mes notes<template v-if="month !== 'all'"> · {{ formatMonth(month) }}</template>
      </span>
      <span v-if="month !== 'all'" class="fin-small text-medium-emphasis text-no-wrap">
        <template v-if="status === 'saving'">Enregistrement…</template>
        <template v-else-if="status === 'error'">
          <span class="text-error">Non enregistré</span>
          <PmBtn variant="text" tone="danger" size="sm" @click="save">Réessayer</PmBtn>
        </template>
        <template v-else-if="status === 'saved'">
          <v-icon :icon="mdiCheck" size="13" />
          Enregistré
        </template>
      </span>
    </div>

    <v-skeleton-loader v-if="isLoading" type="paragraph" />

    <!-- Toutes les périodes : les notes de chaque mois, en lecture -->
    <template v-else-if="month === 'all'">
      <div v-if="!allNotes.length" class="fin-text text-medium-emphasis">
        Aucune note pour l'instant. Choisis un mois pour écrire la sienne.
      </div>
      <div v-else class="d-flex flex-column ga-3">
        <div v-for="note in allNotes" :key="note.month">
          <div class="fin-small font-weight-bold text-medium-emphasis mb-1">{{ formatMonth(note.month) }}</div>
          <div class="fin-text note-text">{{ note.content }}</div>
        </div>
      </div>
    </template>

    <v-textarea
      v-else
      v-model="content"
      placeholder="Tes remarques sur ce mois : budget, abonnements à résilier, à vérifier sur le prochain relevé…"
      variant="solo-filled"
      flat
      rows="2"
      auto-grow
      hide-details
      maxlength="20000"
      @update:model-value="scheduleSave"
      @blur="flush"
    />
  </v-card>
</template>

<script setup lang="ts">
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
// Note libre de la page Finances, une par mois : enregistrée toute seule peu après la frappe (et en
// changeant de mois, en quittant le champ ou la page), sans bouton.
import useToast from '@/composables/utils/useToast'
import { financeService } from '@/services/financeService'
import { mdiCheck, mdiNoteEditOutline } from '@mdi/js'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'

const props = defineProps<{
  month: string // 'YYYY-MM' ou 'all'
  formatMonth: (month: string) => string
}>()

const SAVE_DELAY_MS = 900

const toast = useToast()
// Notes enregistrées, par mois
const notes = ref(new Map<string, string>())
const content = ref('')
const isLoading = ref(true)
const status = ref<'idle' | 'saving' | 'saved' | 'error'>('idle')
let timer: ReturnType<typeof setTimeout> | null = null
// Mois de la note en cours de saisie (le mois affiché peut changer avant l'enregistrement)
let editedMonth = props.month

const allNotes = computed(() =>
  [...notes.value.entries()]
    .filter(([, text]) => text.trim())
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([month, text]) => ({ month, content: text }))
)

const save = async () => {
  if (timer) clearTimeout(timer)
  timer = null
  const month = editedMonth
  const value = content.value
  if (month === 'all' || value === (notes.value.get(month) ?? '')) return
  status.value = 'saving'
  try {
    await financeService.saveNote(month, value)
    notes.value = new Map(notes.value).set(month, value)
    status.value = 'saved'
  } catch (error) {
    console.error('finance saveNote', error)
    status.value = 'error'
  }
}

const scheduleSave = () => {
  editedMonth = props.month
  if (timer) clearTimeout(timer)
  timer = setTimeout(save, SAVE_DELAY_MS)
}

const flush = () => {
  if (timer) save()
}

// Changement de mois : on enregistre la note en cours, puis on affiche celle du nouveau mois
watch(
  () => props.month,
  async (month) => {
    if (timer) await save()
    editedMonth = month
    content.value = notes.value.get(month) ?? ''
    status.value = 'idle'
  }
)

onMounted(async () => {
  try {
    const list = await financeService.listNotes()
    notes.value = new Map(list.map((n) => [n.month, n.content]))
    content.value = notes.value.get(props.month) ?? ''
  } catch (error) {
    console.error('finance listNotes', error)
    toast.displayError({ message: 'Impossible de charger les notes' })
  } finally {
    isLoading.value = false
  }
})

onBeforeUnmount(flush)
</script>

<style scoped>
.note-text {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
</style>
