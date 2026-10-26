<template>
  <BaseDialog :fullscreen="false" card-class="rounded-xl" card-style="width: 700px; max-width: 95vw;">
    <template #dialog-text>
      <div class="pa-6">
        <div class="d-flex align-center justify-space-between mb-4">
          <BaseTypography
            :variant="ITypographyVariant.h3"
            :text="hasExistingNotes ? 'Modifier les notes de l\'album' : 'Ajouter des notes à l\'album'"
            class="font-weight-bold"
          />
          <v-btn :icon="mdiClose" variant="text" size="small" @click="close()" />
        </div>
        <div style="max-height: 65vh; overflow-y: auto" class="pr-1">
          <!-- Album de plus d'un mois : seulement les jours qui ont des photos (cf. albumNoteDays.ts) -->
          <p v-if="isLong" class="text-caption text-medium-emphasis mb-4">
            Album de plus d'un mois : seuls les jours où vous avez des photos peuvent avoir une note.
          </p>
          <p v-if="!noteDays.length" class="text-body-2 text-medium-emphasis mb-4">
            Aucun jour de cet album n'a encore de photo : ajoutez des photos pour pouvoir écrire des notes.
          </p>
          <div v-for="dayNum in noteDays" :key="dayNum" class="mb-5">
            <template v-for="index in [dayNum - 1]" :key="index">
              <div class="d-flex align-center mb-2">
                <div v-if="!isLong" class="day-badge mr-3">{{ dayNum }}</div>
                <BaseTypography
                  :text="
                    isLong ? capitalize(getDayDateFormatted(index)) : `Jour ${dayNum} — ${getDayDateFormatted(index)}`
                  "
                  :variant="ITypographyVariant.body1"
                  class="font-weight-semiBold"
                />
              </div>
              <BaseInputTextarea
                v-model="dayTexts[index]"
                :label="isLong ? 'Notes du jour' : `Notes du jour ${dayNum}`"
                :rows="3"
                auto-grow
              />
              <!-- Adresses liées -->
              <div class="mt-2">
                <BaseInputAutocomplete
                  :id="`adresse-autocomplete-day-${index + 1}`"
                  :model-value="autocompleteValues[index + 1] ?? null"
                  :items="adresseOptions"
                  label="Lier une adresse..."
                  density="compact"
                  hide-details="auto"
                  no-data-text="Aucune adresse trouvée"
                  @update:model-value="(val: number | null) => addAdresse(index + 1, val)"
                />
                <div v-if="dayAdressesMap[index + 1]?.length" class="d-flex flex-wrap gap-2 mt-2">
                  <v-chip
                    v-for="adresseId in dayAdressesMap[index + 1]"
                    :key="adresseId"
                    closable
                    size="small"
                    color="primary"
                    variant="tonal"
                    @click:close="removeAdresse(index + 1, adresseId)"
                  >
                    {{ getAdresseName(adresseId) }}
                  </v-chip>
                </div>
              </div>
            </template>
          </div>
        </div>
        <div class="d-flex justify-end ga-3 mt-6">
          <BaseBtnPrimary variant="outlined" text="Annuler" @click="close()" :loading="isSaving" />
          <BaseBtnPrimary text="Sauvegarder" @click="save()" :loading="isSaving" />
        </div>
      </div>
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
import BaseDialog from '@/components/ui-kit/containment/BaseDialog.vue'
import BaseInputTextarea from '@/components/ui-kit/form/BaseInputTextarea.vue'
import { mdiClose } from '@mdi/js'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { useUpdateVoyageNotes } from '@/composables/voyages/useUpdateVoyageNotes'
import { loadAddresses } from '@/services/adressesService'
import { useAuthStore } from '@/stores/authStore'
import useModalStore from '@/stores/modalStore'
import type { IAdresse } from '@/views/adressesPage/interfaces/IAdresse'
import type { IVoyage } from '@/views/voyagesPage/interfaces/IVoyage'
import { computed, onMounted, ref } from 'vue'
import type { IPhoto } from '@/interfaces/IPhoto'
import { isLongAlbum, noteDayNumbers } from '../helpers/albumNoteDays'

// `photos` : photos de l'album, pour savoir quels jours en ont (album de plus d'un mois).
const props = defineProps<{
  voyage: IVoyage
  photos?: IPhoto[]
  onSaved: (notes: string[], dayAdresses: Record<number, number[]>) => void
}>()

const { close } = useModalStore()
const { updateVoyageNotes, isLoading: isSaving } = useUpdateVoyageNotes()
const authStore = useAuthStore()

const hasExistingNotes = computed(() => Array.isArray(props.voyage.notes) && props.voyage.notes.length > 0)

const allAdresses = ref<IAdresse[]>([])

const adresseOptions = computed(() => allAdresses.value.map((a) => ({ label: a.title, value: a.id })))

const getAdresseName = (id: number): string => allAdresses.value.find((a) => a.id === id)?.title ?? String(id)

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
const MONTHS_FR = ['jan.', 'fév.', 'mar.', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sep.', 'oct.', 'nov.', 'déc.']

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

const dayTexts = ref<string[]>(
  (() => {
    const texts = Array.from({ length: numberOfDays.value }, () => '')
    for (const note of props.voyage.notes ?? []) {
      const match = note.match(/^Jour\s*(\d+)\s*:\s*([\s\S]*)$/)
      if (match) {
        const dayNum = parseInt(match[1] ?? '0')
        const text = match[2] ?? ''
        if (dayNum >= 1 && dayNum <= numberOfDays.value) {
          texts[dayNum - 1] = text
        }
      }
    }
    return texts
  })()
)

// Jours ouverts aux notes : tous (album d'un mois au plus), sinon ceux qui ont des photos ou déjà une note
const isLong = computed(() => isLongAlbum(props.voyage.startDate, props.voyage.endDate))
const noteDays = computed(() =>
  noteDayNumbers(
    props.voyage.startDate,
    props.voyage.endDate,
    props.photos ?? [],
    dayTexts.value.map((text, i) => (text.trim() ? i + 1 : 0)).filter(Boolean)
  )
)
const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

const dayAdressesMap = ref<Record<number, number[]>>(JSON.parse(JSON.stringify(props.voyage.dayAdresses ?? {})))

const autocompleteValues = ref<Record<number, number | null>>({})

const addAdresse = (dayNum: number, adresseId: number | null) => {
  if (!adresseId) {
    return
  }
  if (!dayAdressesMap.value[dayNum]) {
    dayAdressesMap.value[dayNum] = []
  }
  if (!dayAdressesMap.value[dayNum]!.includes(adresseId)) {
    dayAdressesMap.value[dayNum] = [...dayAdressesMap.value[dayNum]!, adresseId]
  }
  autocompleteValues.value[dayNum] = null
}

const removeAdresse = (dayNum: number, adresseId: number) => {
  if (!dayAdressesMap.value[dayNum]) {
    return
  }
  dayAdressesMap.value[dayNum] = dayAdressesMap.value[dayNum]!.filter((id) => id !== adresseId)
  if (dayAdressesMap.value[dayNum]!.length === 0) {
    delete dayAdressesMap.value[dayNum]
  }
}

const save = async () => {
  try {
    const notes = dayTexts.value
      .map((text, i) => ({ text: text.trim(), dayNum: i + 1 }))
      .filter(({ text }) => text.length > 0)
      .map(({ text, dayNum }) => `Jour ${dayNum}: ${text}`)

    await updateVoyageNotes(props.voyage.id, notes, dayAdressesMap.value)
    props.onSaved(notes, dayAdressesMap.value)
    close()
  } catch {
    // Erreur déjà gérée par le composable
  }
}

onMounted(async () => {
  // On ne doit pouvoir lier que ses propres adresses, pas celles de tout le monde.
  allAdresses.value = await loadAddresses(authStore.currentUsername ?? undefined)
})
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
