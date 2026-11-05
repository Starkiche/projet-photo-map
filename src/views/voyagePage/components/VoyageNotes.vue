<template>
  <div class="notes-view">
    <!-- Album de plus d'un mois sans photo : aucun jour à afficher (cf. albumNoteDays.ts) -->
    <p v-if="!dayGroups.length" class="pm-text-xs text-medium-emphasis text-center py-8">
      Album de plus d'un mois : seuls les jours où il y a des photos peuvent avoir une note. Ajoutez des photos pour
      commencer.
    </p>
    <div v-for="group in dayGroups" :key="group.dayNum" class="day-section">
      <!-- En-tête du jour -->
      <div class="d-flex align-center mb-4">
        <div v-if="!isLong" class="day-badge mr-3">
          <BaseTypography
            :text="String(group.dayNum)"
            :variant="ITypographyVariant.caption"
            class="font-weight-bold text-white"
          />
        </div>
        <BaseTypography
          :text="
            isLong
              ? group.dateFormatted.charAt(0).toUpperCase() + group.dateFormatted.slice(1)
              : `Jour ${group.dayNum} — ${group.dateFormatted}`
          "
          :variant="ITypographyVariant.body1"
          class="text-black600 font-weight-semiBold flex-grow-1"
        />
        <!-- Propriétaire : modification du bloc sur place (note + adresses liées du jour). PC : bouton
             avec libellé (l'icône seule passait inaperçue) ; mobile : icône seule. -->
        <v-btn
          v-if="isOwnProfile && editingDay !== group.dayNum && !smAndDown"
          :prepend-icon="mdiPencilOutline"
          variant="tonal"
          size="small"
          color="primary"
          rounded="pill"
          class="text-none"
          :disabled="editingDay !== null"
          @click="startEdit(group)"
        >
          {{ group.note ? 'Modifier' : 'Ajouter une note' }}
        </v-btn>
        <v-btn
          v-else-if="isOwnProfile && editingDay !== group.dayNum"
          :icon="mdiPencilOutline"
          variant="text"
          size="small"
          color="primary"
          :aria-label="`Modifier la note du jour ${group.dayNum}`"
          :disabled="editingDay !== null"
          @click="startEdit(group)"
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
              <VideoBadge v-if="photo.type === 'video'" :duration="photo.duration" />
            </div>
          </div>
        </div>

        <!-- Colonne note -->
        <div v-if="editingDay === group.dayNum" class="note-column note-column--editing">
          <BaseInputTextarea v-model="editText" :label="`Note du jour ${group.dayNum}`" :rows="4" auto-grow autofocus />
          <BaseInputAutocomplete
            :id="`note-adresse-day-${group.dayNum}`"
            :model-value="null"
            v-model:search="adresseSearch"
            :items="adresseOptions"
            label="Lier une adresse..."
            density="compact"
            hide-details="auto"
            no-data-text="Aucune adresse trouvée"
            class="mt-2"
            @update:model-value="(val: number | null) => addEditAdresse(val)"
          />
          <div v-if="editAdresses.length" class="d-flex flex-wrap ga-2 mt-2">
            <v-chip
              v-for="adresseId in editAdresses"
              :key="adresseId"
              closable
              size="small"
              color="primary"
              variant="tonal"
              @click:close="editAdresses = editAdresses.filter((id) => id !== adresseId)"
            >
              {{ adresseName(adresseId) }}
            </v-chip>
          </div>
          <div class="d-flex justify-end ga-2 mt-3">
            <BaseBtnPrimary text="Annuler" variant="outlined" size="small" :disabled="isSaving" @click="cancelEdit()" />
            <BaseBtnPrimary
              text="Enregistrer"
              size="small"
              :prepend-icon="mdiCheck"
              :loading="isSaving"
              @click="saveEdit()"
            />
          </div>
        </div>
        <div v-else class="note-column">
          <!-- Album partagé : la note du créateur porte son nom et son avatar, comme celles des membres. -->
          <div v-if="isShared && albumMembers?.owner && (group.note || isOwnProfile)" class="note-author">
            <span class="note-author__avatar">
              <img v-if="albumMembers.owner.avatarUrl" :src="albumMembers.owner.avatarUrl" alt="" />
              <span v-else>{{ initialOf(albumMembers.owner) }}</span>
            </span>
            {{ albumMembers.owner.displayName || albumMembers.owner.username }}
          </div>
          <!-- Propriétaire : un clic sur la note (ou sur « Pas de note ») ouvre aussi l'édition. -->
          <div
            v-if="group.note"
            class="note-text mb-3"
            :class="{ 'note-editable': canClickToEdit }"
            @click="canClickToEdit && startEdit(group)"
          >
            <BaseTypography :text="group.note" :variant="ITypographyVariant.body2" class="text-black800" />
          </div>
          <div
            v-else-if="!isShared || isOwnProfile || !notesOfDay(group.dayNum).length"
            class="note-empty pa-3 mb-3"
            :class="{ 'note-editable': canClickToEdit }"
            @click="canClickToEdit && startEdit(group)"
          >
            <BaseTypography
              :text="
                isOwnProfile ? 'Pas de note pour ce jour. Cliquez pour en ajouter une.' : 'Pas de note pour ce jour.'
              "
              :variant="ITypographyVariant.body2"
              class="text-grey400 font-italic"
            />
          </div>

          <!-- Album partagé : notes des membres (avatar + nom). Chacun écrit / modifie la sienne ; le
               créateur peut supprimer celles des autres. -->
          <template v-if="isShared">
            <div v-for="memberNote in notesOfDay(group.dayNum)" :key="memberNote.author.username" class="member-note">
              <div class="note-author">
                <span class="note-author__avatar">
                  <img v-if="memberNote.author.avatarUrl" :src="memberNote.author.avatarUrl" alt="" />
                  <span v-else>{{ initialOf(memberNote.author) }}</span>
                </span>
                <span class="flex-grow-1">{{ memberNote.author.displayName || memberNote.author.username }}</span>
                <button
                  v-if="memberNote.author.username === currentUsername && editingMemberDay !== group.dayNum"
                  type="button"
                  class="note-author__action"
                  aria-label="Modifier ma note"
                  @click="startMemberEdit(group.dayNum, memberNote.text)"
                >
                  <v-icon :icon="mdiPencilOutline" size="16" />
                </button>
                <button
                  v-if="memberNote.author.username === currentUsername || isOwnProfile"
                  type="button"
                  class="note-author__action note-author__action--danger"
                  aria-label="Supprimer la note"
                  @click="removeMemberNote(group.dayNum, memberNote.author.username)"
                >
                  <v-icon :icon="mdiTrashCanOutline" size="16" />
                </button>
              </div>
              <div
                v-if="!(memberNote.author.username === currentUsername && editingMemberDay === group.dayNum)"
                class="note-text mb-3"
              >
                <BaseTypography :text="memberNote.text" :variant="ITypographyVariant.body2" class="text-black800" />
              </div>
            </div>

            <!-- Ma note de membre : édition sur place. -->
            <div v-if="editingMemberDay === group.dayNum" class="member-note-editor">
              <BaseInputTextarea
                v-model="memberText"
                :label="`Ma note du jour ${group.dayNum}`"
                :rows="3"
                auto-grow
                autofocus
              />
              <div class="d-flex justify-end ga-2 mt-2">
                <BaseBtnPrimary
                  text="Annuler"
                  variant="outlined"
                  size="small"
                  :disabled="isSavingMember"
                  @click="editingMemberDay = null"
                />
                <BaseBtnPrimary
                  text="Enregistrer"
                  size="small"
                  :prepend-icon="mdiCheck"
                  :loading="isSavingMember"
                  @click="saveMemberNote(group.dayNum)"
                />
              </div>
            </div>
            <BaseBtnPrimary
              v-else-if="isMember && !notesOfDay(group.dayNum).some((n) => n.author.username === currentUsername)"
              text="Ajouter ma note"
              variant="tonal"
              size="small"
              :prepend-icon="mdiPlus"
              class="mb-3"
              @click="startMemberEdit(group.dayNum, '')"
            />
          </template>

          <!-- Adresses liées -->
          <div v-if="group.linkedAdresses.length" class="d-flex flex-wrap ga-2 mt-2">
            <v-chip
              v-for="adresse in group.linkedAdresses"
              :key="adresse.id"
              size="small"
              color="primary"
              variant="tonal"
              class="cursor-pointer font-weight-semiBold"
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
      <div class="photos-grid" :style="smAndDown ? { gridTemplateColumns: 'repeat(3, 1fr)', gap: '3px' } : {}">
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
          <VideoBadge v-if="photo.type === 'video'" :duration="photo.duration" />
        </div>
      </div>
    </div>
  </div>

  <!-- Sidebar adresse -->
  <AdresseCardSidebar :adresse="selectedAdresse" :is-own-profile="isOwnProfile" @close="selectedAdresse = null" />
</template>

<script setup lang="ts">
import VideoBadge from '@/components/app/VideoBadge.vue'
import type { IPhoto } from '@/interfaces/IPhoto'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import type { IAdresse } from '@/views/adressesPage/interfaces/IAdresse'
import AdresseCardSidebar from '@/views/adressesPage/components/AdresseCardSidebar.vue'
import type { IVoyage } from '@/views/voyagesPage/interfaces/IVoyage'
import BaseInputTextarea from '@/components/ui-kit/form/BaseInputTextarea.vue'
import { useUpdateVoyageNotes } from '@/composables/voyages/useUpdateVoyageNotes'
import { loadAddresses } from '@/services/adressesService'
import { useAuthStore } from '@/stores/authStore'
import { mdiCheck, mdiMapMarkerOutline, mdiPencilOutline, mdiPlus, mdiTrashCanOutline } from '@mdi/js'
import { computed, nextTick, ref, watch } from 'vue'
import { isLongAlbum, noteDayNumbers } from '../helpers/albumNoteDays'
import {
  sharedAlbumErrorOf,
  sharedAlbumService,
  type AlbumMembers,
  type AlbumUser,
  type MemberNote
} from '@/services/sharedAlbumService'
import useToast from '@/composables/utils/useToast'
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
  // Album partagé : créateur, membres et mon statut (cf. sharedAlbumService.ts).
  albumMembers?: AlbumMembers | null
}>()

const emit = defineEmits<{
  'open-photo': [photos: IPhoto[], startIndex: number]
  // Après modification d'un bloc : notes et adresses liées complètes, pour mettre à jour l'album.
  'notes-updated': [notes: string[], dayAdresses: Record<number, number[]>]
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

// Album de plus d'un mois : seuls les jours avec des photos (ou déjà une note) sont affichés
// (cf. albumNoteDays.ts) — pas des centaines de jours vides.
const isLong = computed(() => isLongAlbum(props.voyageInfo.startDate, props.voyageInfo.endDate))

const dayGroups = computed<DayGroup[]>(() => {
  const start = parseDMYDash(props.voyageInfo.startDate)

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

  const daysWithNotes = [
    ...notesMap.keys(),
    ...memberNotes.value.map((n) => n.day),
    ...Object.keys(props.voyageInfo.dayAdresses ?? {}).map(Number)
  ]
  const days = noteDayNumbers(props.voyageInfo.startDate, props.voyageInfo.endDate, props.photos, daysWithNotes)
  const groups: DayGroup[] = []
  for (const dayNum of days) {
    const i = dayNum - 1
    const date = addDays(start, i)
    const key = voyageDayKeys.value[i]!
    const linkedIds = props.voyageInfo.dayAdresses?.[dayNum] ?? []
    const linkedAdresses = linkedIds
      .map((id) => props.allAdresses?.find((a) => a.id === id) ?? ownAdresses.value?.find((a) => a.id === id))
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

// --- Modification d'un bloc (un seul à la fois) -------------------------------------------
// Les notes sont stockées en entier ("Jour N: texte" par jour + adresses liées par jour) : on
// remplace uniquement le jour modifié et on renvoie l'ensemble (même route que l'ancienne modale).
const authStore = useAuthStore()

// ─── Album partagé : notes des membres ──────────────────────────────────────────────────────
const toast = useToast()
const isShared = computed(() => !!props.voyageInfo.isShared)
const isMember = computed(() => props.albumMembers?.myStatus === 'accepted')
const currentUsername = computed(() => authStore.currentUsername)
const memberNotes = ref<MemberNote[]>([])
const editingMemberDay = ref<number | null>(null)
const memberText = ref('')
const isSavingMember = ref(false)

const initialOf = (user: AlbumUser) => (user.displayName || user.username).charAt(0).toUpperCase()
const notesOfDay = (day: number) => memberNotes.value.filter((n) => n.day === day)

const loadMemberNotes = async () => {
  memberNotes.value = isShared.value ? await sharedAlbumService.memberNotes(props.voyageInfo.id).catch(() => []) : []
}
watch(() => [props.voyageInfo.id, isShared.value], loadMemberNotes, { immediate: true })

const startMemberEdit = (day: number, text: string) => {
  editingMemberDay.value = day
  memberText.value = text
}

const saveMemberNote = async (day: number) => {
  isSavingMember.value = true
  try {
    await sharedAlbumService.saveMemberNote(props.voyageInfo.id, day, memberText.value)
    editingMemberDay.value = null
    await loadMemberNotes()
  } catch (err) {
    toast.displayError({ message: sharedAlbumErrorOf(err, "La note n'a pas pu être enregistrée.") })
  } finally {
    isSavingMember.value = false
  }
}

const removeMemberNote = async (day: number, username: string) => {
  try {
    await sharedAlbumService.deleteMemberNote(props.voyageInfo.id, day, username)
    await loadMemberNotes()
  } catch (err) {
    toast.displayError({ message: sharedAlbumErrorOf(err, "La note n'a pas pu être supprimée.") })
  }
}
const { updateVoyageNotes, isLoading: isSaving } = useUpdateVoyageNotes()
const editingDay = ref<number | null>(null)
// Clic direct sur la note pour l'éditer (propriétaire, aucun autre bloc en cours d'édition).
const canClickToEdit = computed(() => !!props.isOwnProfile && editingDay.value === null)
const editText = ref('')
const editAdresses = ref<number[]>([])
// Texte tapé dans le champ « Lier une adresse » : vidé dès qu'une adresse est choisie (sinon il restait
// affiché jusqu'à la sortie du champ).
const adresseSearch = ref('')
// On ne peut lier que ses propres adresses : chargées à la première modification.
const ownAdresses = ref<IAdresse[] | null>(null)

const adresseOptions = computed(() =>
  (ownAdresses.value ?? [])
    .filter((a) => !editAdresses.value.includes(a.id))
    .map((a) => ({ label: a.title, value: a.id }))
)
const adresseName = (id: number) =>
  ownAdresses.value?.find((a) => a.id === id)?.title ?? props.allAdresses?.find((a) => a.id === id)?.title ?? String(id)

const startEdit = async (group: DayGroup) => {
  editingDay.value = group.dayNum
  editText.value = group.note ?? ''
  editAdresses.value = [...(props.voyageInfo.dayAdresses?.[group.dayNum] ?? [])]
  if (ownAdresses.value === null) {
    ownAdresses.value = await loadAddresses(authStore.currentUsername ?? undefined).catch(() => [])
  }
}

const cancelEdit = () => {
  editingDay.value = null
}

const addEditAdresse = (id: number | null) => {
  if (id && !editAdresses.value.includes(id)) {
    editAdresses.value = [...editAdresses.value, id]
  }
  // Après le tour de Vuetify, qui remet sa propre valeur dans le champ à la sélection.
  nextTick(() => {
    adresseSearch.value = ''
  })
}

const saveEdit = async () => {
  const dayNum = editingDay.value
  if (dayNum === null) return
  const texts = new Map<number, string>()
  for (const note of props.voyageInfo.notes ?? []) {
    const match = note.match(/^Jour\s*(\d+)\s*:\s*([\s\S]*)$/)
    if (match) texts.set(parseInt(match[1] ?? '0'), match[2] ?? '')
  }
  texts.set(dayNum, editText.value.trim())
  const notes = [...texts.entries()]
    .filter(([, text]) => text.trim().length > 0)
    .sort(([a], [b]) => a - b)
    .map(([day, text]) => `Jour ${day}: ${text}`)
  const dayAdresses: Record<number, number[]> = { ...(props.voyageInfo.dayAdresses ?? {}) }
  if (editAdresses.value.length) dayAdresses[dayNum] = editAdresses.value
  else delete dayAdresses[dayNum]
  try {
    await updateVoyageNotes(props.voyageInfo.id, notes, dayAdresses)
    emit('notes-updated', notes, dayAdresses)
    editingDay.value = null
  } catch {
    // Erreur déjà affichée par le composable : on reste en mode édition.
  }
}

const undatedPhotos = computed<IPhoto[]>(() => {
  const keySet = new Set(voyageDayKeys.value)
  return props.photos.filter((photo) => !keySet.has(toPhotoDateKey(photo.date)))
})
</script>

<style scoped>
.note-author {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 6px;
  font-size: var(--pm-text-sm);
  font-weight: 700;
}

.note-author__avatar {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  flex-shrink: 0;
  overflow: hidden;
  border-radius: 50%;
  background: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-pmWhite));
  font-size: var(--pm-text-2xs);
}

.note-author__avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.note-author__action {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border: none;
  border-radius: 50%;
  background: none;
  color: rgb(var(--v-theme-primary));
  cursor: pointer;
}

.note-author__action:hover {
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
}

.note-author__action--danger {
  color: rgb(var(--v-theme-error));
}

.member-note-editor {
  margin-bottom: 12px;
}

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
  border-radius: var(--pm-radius-xl);
  border: 1px solid rgba(var(--v-border-color), 0.08);
  box-shadow: var(--pm-shadow-lg);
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
  box-shadow: var(--pm-shadow-primary);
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

/* Édition : toute la largeur disponible (étirée même quand les colonnes sont empilées, où
   .day-content aligne ses enfants au début et les réduisait à la largeur de leur contenu). */
.note-column--editing {
  align-self: stretch;
  width: 100%;
}

.note-column--editing :deep(.v-input) {
  width: 100%;
}

.photos-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

/* Même traitement de survol que la masonry (VoyageConsultPage.vue) : cohérent partout où on
   affiche des vignettes cliquables dans cette page. */
.photo-thumb {
  position: relative;
  border-radius: var(--pm-radius-md);
  overflow: hidden;
  box-shadow: var(--pm-shadow-md);
  transition:
    transform 0.2s ease,
    box-shadow 0.2s ease;
}

.photo-thumb:hover {
  transform: translateY(-2px);
  box-shadow: var(--pm-shadow-md);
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
  background: rgba(var(--v-theme-primary), var(--pm-alpha-8));
  border-left: 3px solid rgb(var(--v-theme-primary));
  border-radius: 0 var(--pm-radius-md) var(--pm-radius-md) 0;
}

.note-editable {
  cursor: text;
  border-radius: var(--pm-radius-md);
  transition: background 0.15s ease;
}

.note-text.note-editable {
  border-radius: 0 var(--pm-radius-md) var(--pm-radius-md) 0;
}

.note-editable:hover {
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
}

@media (max-width: 768px) {
  .day-content {
    flex-direction: column-reverse;
  }

  .photos-column {
    width: 100%;
  }

  .note-column {
    width: 100%;
  }
}

@media (max-width: 600px) {
  .day-section {
    padding: 16px;
    border-radius: var(--pm-radius-lg);
  }

  .photos-grid {
    display: grid;
  }

  .photo-thumb {
    border-radius: var(--pm-radius-sm);
  }
}
</style>
