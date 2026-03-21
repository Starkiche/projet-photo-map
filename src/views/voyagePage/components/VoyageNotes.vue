<template>
  <div class="notes-view pa-4">
    <div v-for="group in dayGroups" :key="group.dayNum" class="day-section mb-8">
      <!-- En-tête du jour -->
      <div class="d-flex align-center mb-3">
        <div class="day-badge mr-3">
          <BaseTypography
            :text="String(group.dayNum)"
            :variant="ITypographyVariant.caption"
            class="font-weight-bold text-white"
          />
        </div>
        <BaseTypography
          :text="`Jour ${group.dayNum} — ${group.dateFormatted}`"
          :variant="ITypographyVariant.body1"
          class="text-black600 font-weight-semiBold"
        />
      </div>

      <BaseDivider class="mb-4" />

      <!-- Contenu : photos à gauche, note à droite -->
      <div class="day-content">
        <!-- Colonne photos -->
        <div class="photos-column">
          <div v-if="group.photos.length === 0" class="no-photos-placeholder">
            <BaseTypography text="Aucune photo ce jour" :variant="ITypographyVariant.caption" class="text-grey500" />
          </div>
          <div v-else class="photos-grid">
            <div
              v-for="photo in group.photos"
              :key="photo.id"
              class="photo-thumb cursor-pointer"
              @click="$emit('open-photo', photo)"
            >
              <v-img :src="photo.thumb || photo.full" cover class="rounded" height="120" width="120" />
            </div>
          </div>
        </div>

        <!-- Colonne note -->
        <div class="note-column">
          <div v-if="group.note" class="note-text pa-3 rounded bg-blue50">
            <BaseTypography :text="group.note" :variant="ITypographyVariant.body2" class="text-black800" />
          </div>
          <div v-else class="note-empty pa-3">
            <BaseTypography
              text="Pas de note pour ce jour."
              :variant="ITypographyVariant.body2"
              class="text-grey400 font-italic"
            />
          </div>
        </div>
      </div>
    </div>

    <!-- Photos non datées -->
    <div v-if="undatedPhotos.length > 0" class="day-section mb-8">
      <div class="d-flex align-center mb-3">
        <div class="day-badge day-badge--undated mr-3">
          <BaseTypography text="?" :variant="ITypographyVariant.caption" class="font-weight-bold text-white" />
        </div>
        <BaseTypography
          text="Photos non datées"
          :variant="ITypographyVariant.body1"
          class="text-black600 font-weight-semiBold"
        />
      </div>
      <BaseDivider class="mb-4" />
      <div class="photos-grid">
        <div
          v-for="photo in undatedPhotos"
          :key="photo.id"
          class="photo-thumb cursor-pointer"
          @click="$emit('open-photo', photo)"
        >
          <v-img :src="photo.thumb || photo.full" cover class="rounded" height="120" width="120" />
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { IPhoto } from '@/interfaces/IPhoto'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import type { IVoyage } from '@/views/voyagesPage/interfaces/IVoyage'
import { computed } from 'vue'

interface DayGroup {
  dayNum: number
  dateFormatted: string
  dateKey: string
  photos: IPhoto[]
  note: string | null
}

const props = defineProps<{
  photos: IPhoto[]
  voyageInfo: IVoyage
}>()

defineEmits<{
  'open-photo': [photo: IPhoto]
}>()

function parseDMYDash(s: string): Date {
  const [dd, mm, yyyy] = s.split('-')
  return new Date(Number(yyyy), Number(mm) - 1, Number(dd))
}

function addDays(date: Date, days: number): Date {
  const result = new Date(date)
  result.setDate(result.getDate() + days)
  return result
}

function toComparableKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function toPhotoDateKey(photoDate: string): string {
  // photo.date est au format "DD/MM/YYYY"
  const parts = photoDate.split('/')
  if (parts.length === 3) {
    const [dd, mm, yyyy] = parts
    return `${yyyy}-${(mm ?? '').padStart(2, '0')}-${(dd ?? '').padStart(2, '0')}`
  }
  // Fallback ISO
  const d = new Date(photoDate)
  if (!isNaN(d.getTime())) {
    return toComparableKey(d)
  }
  return photoDate
}

const DAYS_FR = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi']
const MONTHS_FR = [
  'janvier',
  'février',
  'mars',
  'avril',
  'mai',
  'juin',
  'juillet',
  'août',
  'septembre',
  'octobre',
  'novembre',
  'décembre'
]

function formatDate(date: Date): string {
  return `${DAYS_FR[date.getDay()]} ${date.getDate()} ${MONTHS_FR[date.getMonth()]} ${date.getFullYear()}`
}

const voyageDayKeys = computed<string[]>(() => {
  const start = parseDMYDash(props.voyageInfo.startDate)
  const end = parseDMYDash(props.voyageInfo.endDate)
  const diffDays = Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24))
  const numDays = diffDays + 1
  const keys: string[] = []
  for (let i = 0; i < numDays; i++) {
    keys.push(toComparableKey(addDays(start, i)))
  }
  return keys
})

const dayGroups = computed<DayGroup[]>(() => {
  const start = parseDMYDash(props.voyageInfo.startDate)
  const numDays = voyageDayKeys.value.length

  // Map dayNum -> note text
  const notesMap = new Map<number, string>()
  for (const note of props.voyageInfo.notes ?? []) {
    const match = note.match(/^Jour\s*(\d+)\s*:\s*([\s\S]*)$/)
    if (match) {
      notesMap.set(parseInt(match[1] ?? '0'), match[2] ?? '')
    }
  }

  // Map dateKey -> photos[]
  const photosMap = new Map<string, IPhoto[]>()
  for (const photo of props.photos) {
    const key = toPhotoDateKey(photo.date)
    if (!photosMap.has(key)) {
      photosMap.set(key, [])
    }
    photosMap.get(key)!.push(photo)
  }

  const groups: DayGroup[] = []
  for (let i = 0; i < numDays; i++) {
    const date = addDays(start, i)
    const key = voyageDayKeys.value[i]!
    groups.push({
      dayNum: i + 1,
      dateFormatted: formatDate(date),
      dateKey: key,
      photos: photosMap.get(key) ?? [],
      note: notesMap.get(i + 1) ?? null
    })
  }
  return groups
})

const undatedPhotos = computed<IPhoto[]>(() => {
  const keySet = new Set(voyageDayKeys.value)
  return props.photos.filter((photo) => !keySet.has(toPhotoDateKey(photo.date)))
})
</script>

<style scoped>
.day-badge {
  background-color: rgb(var(--v-theme-primary));
  border-radius: 50%;
  width: 36px;
  height: 36px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  line-height: 1;
}

.day-badge--undated {
  background-color: rgb(var(--v-theme-grey500, 158, 158, 158));
}

.day-content {
  display: flex;
  gap: 24px;
  align-items: flex-start;
}

.photos-column {
  width: 40%;
  flex-shrink: 0;
}

.note-column {
  flex: 1;
  min-width: 0;
}

.photos-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.photo-thumb {
  border-radius: 4px;
  overflow: hidden;
}

.no-photos-placeholder {
  padding: 16px 0;
}

.note-text {
  white-space: pre-wrap;
  line-height: 1.6;
}

@media (max-width: 768px) {
  .day-content {
    flex-direction: column-reverse;
  }

  .photos-column {
    width: 100%;
  }
}
</style>
