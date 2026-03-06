<template>
  <BaseDialog :fullscreen="false" :transparent="false" width="700px">
    <template #dialog-title>
      <BaseTypography
        :variant="ITypographyVariant.h3"
        :text="hasExistingNotes ? 'Modifier les notes de voyage' : 'Ajouter des notes de voyage'"
        class="font-weight-bold"
      />
    </template>

    <template #dialog-text>
      <div style="max-height: 70vh; overflow-y: auto" class="pa-2">
        <div v-for="(_, index) in dayTexts" :key="index" class="mb-5">
          <div class="d-flex align-center mb-2">
            <div class="day-badge mr-3">{{ index + 1 }}</div>
            <BaseTypography
              :text="`Jour ${index + 1} — ${getDayDateFormatted(index)}`"
              :variant="ITypographyVariant.body1"
              class="font-weight-semiBold"
            />
          </div>
          <BaseInputTextarea
            v-model="dayTexts[index]"
            :label="`Notes du jour ${index + 1}`"
            :rows="3"
            auto-grow
          />
        </div>
      </div>
    </template>

    <template #dialog-actions>
      <BaseBtnPrimary class="my-2" variant="outlined" text="Annuler" @click="close()" :loading="isSaving" />
      <BaseBtnPrimary class="ma-2" text="Sauvegarder" @click="save()" :loading="isSaving" />
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
import BaseDialog from '@/components/ui-kit/containment/BaseDialog.vue'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import BaseInputTextarea from '@/components/ui-kit/form/BaseInputTextarea.vue'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { useUpdateVoyageNotes } from '@/composables/voyages/useUpdateVoyageNotes'
import useModalStore from '@/stores/modalStore'
import type { IVoyage } from '@/views/voyagesPage/interfaces/IVoyage'
import { computed, ref } from 'vue'

const props = defineProps<{
  voyage: IVoyage
  onSaved: (notes: string[]) => void
}>()

const { close } = useModalStore()
const { updateVoyageNotes, isLoading: isSaving } = useUpdateVoyageNotes()

const hasExistingNotes = computed(() => Array.isArray(props.voyage.notes) && props.voyage.notes.length > 0)

function parseDMYDash(s: string): Date {
  const [dd, mm, yyyy] = s.split('-')
  return new Date(Number(yyyy), Number(mm) - 1, Number(dd))
}

function addDays(date: Date, days: number): Date {
  const result = new Date(date)
  result.setDate(result.getDate() + days)
  return result
}

const DAYS_FR = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.']
const MONTHS_FR = [
  'jan.', 'fév.', 'mar.', 'avr.', 'mai', 'juin',
  'juil.', 'août', 'sep.', 'oct.', 'nov.', 'déc.'
]

function getDayDateFormatted(index: number): string {
  const start = parseDMYDash(props.voyage.startDate)
  const date = addDays(start, index)
  return `${DAYS_FR[date.getDay()]} ${date.getDate()} ${MONTHS_FR[date.getMonth()]} ${date.getFullYear()}`
}

const numberOfDays = computed(() => {
  if (!props.voyage.startDate || !props.voyage.endDate) {
    return 1
  }
  const start = parseDMYDash(props.voyage.startDate)
  const end = parseDMYDash(props.voyage.endDate)
  const diffDays = Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24))
  return Math.max(1, diffDays + 1)
})

// Initialisation des textes (pré-remplissage si notes existantes)
const dayTexts = ref<string[]>(() => {
  const texts = new Array<string>(numberOfDays.value).fill('')
  for (const note of props.voyage.notes ?? []) {
    const match = note.match(/^Jour\s*(\d+)\s*:\s*([\s\S]*)$/)
    if (match) {
      const dayNum = parseInt(match[1])
      const text = match[2] ?? ''
      if (dayNum >= 1 && dayNum <= numberOfDays.value) {
        texts[dayNum - 1] = text
      }
    }
  }
  return texts
})

const save = async () => {
  try {
    const notes = dayTexts.value
      .map((text, i) => ({ text: text.trim(), dayNum: i + 1 }))
      .filter(({ text }) => text.length > 0)
      .map(({ text, dayNum }) => `Jour ${dayNum}: ${text}`)

    await updateVoyageNotes(props.voyage.id, notes)
    props.onSaved(notes)
    close()
  } catch {
    // Erreur déjà gérée par le composable
  }
}
</script>

<style scoped>
.day-badge {
  background-color: rgb(var(--v-theme-primary));
  color: white;
  border-radius: 50%;
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 700;
  font-size: 0.8rem;
  flex-shrink: 0;
}
</style>
