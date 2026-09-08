<template>
  <div class="notes-view">
    <div v-for="group in dayGroups" :key="group.dayNum" class="day-section">
      <!-- En-tête du jour -->
      <div class="d-flex align-center mb-4">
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

      <!-- Contenu : photos à gauche, note à droite -->
      <div class="day-content">
        <!-- Colonne photos -->
        <div class="photos-column">
          <div v-if="group.photos.length === 0" class="no-photos-placeholder">
            <BaseTypography text="Aucune photo ce jour" :variant="ITypographyVariant.caption" class="text-grey500" />
          </div>
          <div
            v-else
            class="photos-grid"
            :style="smAndDown ? { gridTemplateColumns: 'repeat(3, 1fr)', gap: '3px' } : {}"
          >
            <div
              v-for="(photo, index) in group.photos"
              :key="photo.id"
              class="photo-thumb cursor-pointer"
              @click="$emit('open-photo', group.photos, index)"
            >
              <v-img
                :src="photo.url || photo.thumb || photo.full"
                cover
                :height="smAndDown ? undefined : 150"
                :width="smAndDown ? undefined : 150"
                :aspect-ratio="smAndDown ? 1 : undefined"
              />
            </div>
          </div>
        </div>

        <!-- Colonne note -->
        <div class="note-column">
          <div v-if="group.note" class="note-text mb-3">
            <BaseTypography :text="group.note" :variant="ITypographyVariant.body2" class="text-black800" />
          </div>
          <div v-else class="note-empty pa-3 mb-3">
            <BaseTypography
              text="Pas de note pour ce jour."
              :variant="ITypographyVariant.body2"
              class="text-grey400 font-italic"
            />
          </div>

          <!-- Adresses liées -->
          <div v-if="group.linkedAdresses.length" class="address-chips d-flex flex-wrap gap-2 mt-2">
            <v-chip
              v-for="adresse in group.linkedAdresses"
              :key="adresse.id"
              size="small"
              color="primary"
              variant="tonal"
              class="cursor-pointer font-weight-semiBold mr-1"
              :prepend-icon="mdiMapMarkerOutline"
              @click="selectedAdresse = adresse"
            >
              {{ adresse.title }}
            </v-chip>
          </div>
        </div>
      </div>
    </div>

    <!-- Photos non datées -->
    <div v-if="undatedPhotos.length > 0" class="day-section">
      <div class="d-flex align-center mb-4">
        <div class="day-badge day-badge--undated mr-3">
          <BaseTypography text="?" :variant="ITypographyVariant.caption" class="font-weight-bold text-white" />
        </div>
        <BaseTypography
          text="Photos non datées"
          :variant="ITypographyVariant.body1"
          class="text-black600 font-weight-semiBold"
        />
        <BaseTypography
          text="(Vous pouvez modifier les photos pour changer leur date)"
          :variant="ITypographyVariant.caption"
          class="text-medium-emphasis font-italic ml-2"
        />
      </div>
      <div
        class="photos-grid"
        :style="smAndDown ? { gridTemplateColumns: 'repeat(3, 1fr)', gap: '3px' } : {}"
      >
        <div
          v-for="(photo, index) in undatedPhotos"
          :key="photo.id"
          class="photo-thumb cursor-pointer"
          @click="$emit('open-photo', undatedPhotos, index)"
        >
          <v-img
            :src="photo.url || photo.thumb || photo.full"
            cover
            :height="smAndDown ? undefined : 150"
            :width="smAndDown ? undefined : 150"
            :aspect-ratio="smAndDown ? 1 : undefined"
          />
        </div>
      </div>
    </div>
  </div>

  <!-- Sidebar adresse -->
  <AdresseCardSidebar :adresse="selectedAdresse" :is-own-profile="isOwnProfile" @close="selectedAdresse = null" />
</template>

<script setup lang="ts">
import type { IPhoto } from '@/interfaces/IPhoto'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import type { IAdresse } from '@/views/adressesPage/interfaces/IAdresse'
import AdresseCardSidebar from '@/views/adressesPage/components/AdresseCardSidebar.vue'
import type { IVoyage } from '@/views/voyagesPage/interfaces/IVoyage'
import { mdiMapMarkerOutline } from '@mdi/js'
import { computed, ref } from 'vue'
import { useDisplay } from 'vuetify'

interface DayGroup {
  dayNum: number
  dateFormatted: string
  dateKey: string
  photos: IPhoto[]
  note: string | null
  linkedAdresses: IAdresse[]
}

const props = defineProps<{
  photos: IPhoto[]
  voyageInfo: IVoyage
  allAdresses?: IAdresse[]
  isOwnProfile?: boolean
}>()

defineEmits<{
  'open-photo': [photos: IPhoto[], startIndex: number]
}>()

const selectedAdresse = ref<IAdresse | null>(null)
const { smAndDown } = useDisplay()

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
  const parts = photoDate.split('/')
  if (parts.length === 3) {
    const [dd, mm, yyyy] = parts
    return `${yyyy}-${(mm ?? '').padStart(2, '0')}-${(dd ?? '').padStart(2, '0')}`
  }
  const d = new Date(photoDate)
  if (!isNaN(d.getTime())) {
    return toComparableKey(d)
  }
  return photoDate
}

const DAYS_FR = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi']
const MONTHS_FR = [
  'janvier', 'février', 'mars', 'avril', 'mai', 'juin',
  'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'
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

  const notesMap = new Map<number, string>()
  for (const note of props.voyageInfo.notes ?? []) {
    const match = note.match(/^Jour\s*(\d+)\s*:\s*([\s\S]*)$/)
    if (match) {
      notesMap.set(parseInt(match[1] ?? '0'), match[2] ?? '')
    }
  }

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
    const dayNum = i + 1
    const linkedIds = props.voyageInfo.dayAdresses?.[dayNum] ?? []
    const linkedAdresses = linkedIds
      .map((id) => props.allAdresses?.find((a) => a.id === id))
      .filter((a): a is IAdresse => !!a)

    groups.push({
      dayNum,
      dateFormatted: formatDate(date),
      dateKey: key,
      photos: photosMap.get(key) ?? [],
      note: notesMap.get(dayNum) ?? null,
      linkedAdresses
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
.notes-view {
  display: flex;
  flex-direction: column;
  gap: 20px;
  margin-top: 20px;
}

/* Même langage "carte élevée" que .voyage-header-card/.voyage-toolbar (VoyageConsultActionBar.vue/
   VoyageConsultPage.vue) : chaque jour devient sa propre carte plutôt qu'une simple section
   séparée par un trait plat — la bordure de la carte suffit à séparer les jours, plus besoin du
   BaseDivider sous l'en-tête. */
.day-section {
  background: rgb(var(--v-theme-surface));
  border-radius: 20px;
  border: 1px solid rgba(var(--v-border-color), 0.08);
  box-shadow: 0 4px 28px rgba(0, 0, 0, 0.08);
  padding: 24px;
}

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
  box-shadow: 0 2px 8px rgba(var(--v-theme-primary), 0.4);
}

.day-badge--undated {
  background-color: rgb(var(--v-theme-grey500, 158, 158, 158));
  box-shadow: none;
}

.day-content {
  display: flex;
  gap: 24px;
  align-items: flex-start;
}

.photos-column {
  width: 50%;
  flex-shrink: 0;
}

.note-column {
  flex: 1;
  min-width: 0;
}

.photos-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

/* Même traitement de survol que la masonry (VoyageConsultPage.vue) : cohérent partout où on
   affiche des vignettes cliquables dans cette page. */
.photo-thumb {
  border-radius: 12px;
  overflow: hidden;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.08);
  transition: transform 0.2s ease, box-shadow 0.2s ease;
}

.photo-thumb:hover {
  transform: translateY(-2px);
  box-shadow: 0 8px 22px rgba(0, 0, 0, 0.18);
}

.no-photos-placeholder {
  padding: 16px 0;
}

/* Bulle "citation" (accent de couleur à gauche + fond légèrement teinté) plutôt qu'un rectangle
   plat bg-blue50 sans relief — reste discret (pas d'ombre, la note n'est pas la vedette de la
   carte) tout en se distinguant clairement du reste du contenu. */
.note-text {
  white-space: pre-wrap;
  line-height: 1.6;
  padding: 14px 18px;
  background: rgba(var(--v-theme-primary), 0.06);
  border-left: 3px solid rgb(var(--v-theme-primary));
  border-radius: 0 12px 12px 0;
}

@media (max-width: 768px) {
  .day-content {
    flex-direction: column-reverse;
  }

  .photos-column {
    width: 100%;
  }
}

@media (max-width: 600px) {
  .day-section {
    padding: 16px;
    border-radius: 16px;
  }

  .photos-grid {
    display: grid;
  }

  .photo-thumb {
    border-radius: 8px;
  }

  .address-chips .v-chip {
    margin-bottom: 6px;
  }
}
</style>
