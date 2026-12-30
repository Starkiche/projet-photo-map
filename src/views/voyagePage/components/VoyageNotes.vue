<template>
  <div class="notes-view">
    <!-- Album de plus d'un mois sans photo : aucun jour à afficher (cf. albumNoteDays.ts) -->
    <p v-if="!dayGroups.length" class="pm-text-xs text-medium-emphasis text-center py-8">
      Album de plus d'un mois : seuls les jours où il y a des photos peuvent avoir une note. Ajoutez des photos pour
      commencer.
    </p>
    <!-- Frise « carnet de voyage » : un fil vertical à gauche, une pastille par jour posée dessus.
         Pour chaque jour : en-tête, note(s), adresses liées, puis ses photos. -->
    <div class="notes-timeline">
      <section
        v-for="group in dayGroups"
        :key="group.dayNum"
        class="note-day"
        :class="{ 'note-day--quiet': isQuietDay(group) }"
      >
        <div class="note-day__marker" :class="{ 'note-day__marker--dated': isLong }">
          <template v-if="isLong">
            <span>{{ Number(group.dateKey.slice(8)) }}</span>
            <span class="note-day__marker-month">{{ MONTHS_SHORT_FR[Number(group.dateKey.slice(5, 7)) - 1] }}</span>
          </template>
          <template v-else>{{ group.dayNum }}</template>
        </div>

        <div class="note-day__body">
          <header class="note-day__head">
            <div class="note-day__titles">
              <h3 class="note-day__title">{{ isLong ? capitalize(group.dateFormatted) : `Jour ${group.dayNum}` }}</h3>
              <span v-if="!isLong" class="note-day__date">{{ group.dateFormatted }}</span>
              <span class="note-day__meta">{{ dayMeta(group) }}</span>
            </div>
            <!-- Propriétaire : modification du bloc sur place (note + adresses liées du jour). PC : bouton
                 avec libellé (l'icône seule passait inaperçue) ; mobile : icône seule. -->
            <PmBtn
              v-if="isOwnProfile && editingDay !== group.dayNum && !smAndDown"
              variant="text"
              size="sm"
              :icon="group.note ? mdiPencilOutline : mdiPlus"
              :text="group.note ? 'Modifier' : 'Ajouter une note'"
              :disabled="editingDay !== null"
              @click="startEdit(group)"
            />
            <PmIconBtn
              v-else-if="isOwnProfile && editingDay !== group.dayNum"
              :icon="group.note ? mdiPencilOutline : mdiPlus"
              :label="group.note ? `Modifier la note du jour ${group.dayNum}` : `Ajouter une note au jour ${group.dayNum}`"
              tone="primary"
              :disabled="editingDay !== null"
              @click="startEdit(group)"
            />
          </header>

          <!-- Édition de la note du créateur -->
          <div v-if="editingDay === group.dayNum" class="note-editor">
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
              <PmBtn variant="outline" size="sm" text="Annuler" :disabled="isSaving" @click="cancelEdit()" />
              <PmBtn size="sm" text="Enregistrer" :icon="mdiCheck" :loading="isSaving" @click="saveEdit()" />
            </div>
          </div>

          <!-- Note du créateur. Album partagé : elle porte son nom et son avatar, comme celles des
               membres. Propriétaire : un clic sur la note ouvre aussi l'édition. -->
          <div v-else-if="group.note" class="note-entry">
            <div v-if="isShared && albumMembers?.owner" class="note-author">
              <span class="note-author__avatar">
                <img v-if="albumMembers.owner.avatarUrl" :src="albumMembers.owner.avatarUrl" alt="" />
                <span v-else>{{ initialOf(albumMembers.owner) }}</span>
              </span>
              {{ albumMembers.owner.displayName || albumMembers.owner.username }}
            </div>
            <!-- role / tabindex posés seulement quand la note est modifiable (le lint ne les voit pas). -->
            <!-- eslint-disable-next-line vuejs-accessibility/no-static-element-interactions -->
            <p
              class="note-text"
              :class="{ 'note-editable': canClickToEdit }"
              :role="canClickToEdit ? 'button' : undefined"
              :tabindex="canClickToEdit ? 0 : undefined"
              :aria-label="canClickToEdit ? 'Modifier cette note' : undefined"
              @click="canClickToEdit && startEdit(group)"
              @keydown.enter.prevent="canClickToEdit && startEdit(group)"
            >{{ group.note }}</p>
          </div>

          <!-- Album partagé : notes des membres (avatar + nom). Chacun écrit / modifie la sienne ; le
               créateur peut supprimer celles des autres. -->
          <template v-if="isShared">
            <div v-for="memberNote in notesOfDay(group.dayNum)" :key="memberNote.author.username" class="note-entry">
              <div class="note-author">
                <span class="note-author__avatar">
                  <img v-if="memberNote.author.avatarUrl" :src="memberNote.author.avatarUrl" alt="" />
                  <span v-else>{{ initialOf(memberNote.author) }}</span>
                </span>
                <span class="flex-grow-1">{{ memberNote.author.displayName || memberNote.author.username }}</span>
                <PmIconBtn
                  v-if="memberNote.author.username === currentUsername && editingMemberDay !== group.dayNum"
                  :icon="mdiPencilOutline"
                  label="Modifier ma note"
                  size="sm"
                  tone="primary"
                  @click="startMemberEdit(group.dayNum, memberNote.text)"
                />
                <PmIconBtn
                  v-if="memberNote.author.username === currentUsername || isOwnProfile"
                  :icon="mdiTrashCanOutline"
                  label="Supprimer la note"
                  size="sm"
                  tone="danger"
                  @click="removeMemberNote(group.dayNum, memberNote.author.username)"
                />
              </div>
              <p
                v-if="!(memberNote.author.username === currentUsername && editingMemberDay === group.dayNum)"
                class="note-text"
              >{{ memberNote.text }}</p>
            </div>

            <!-- Ma note de membre : édition sur place. -->
            <div v-if="editingMemberDay === group.dayNum" class="note-editor">
              <BaseInputTextarea
                v-model="memberText"
                :label="`Ma note du jour ${group.dayNum}`"
                :rows="3"
                auto-grow
                autofocus
              />
              <div class="d-flex justify-end ga-2 mt-2">
                <PmBtn variant="outline" size="sm" text="Annuler" :disabled="isSavingMember" @click="editingMemberDay = null" />
                <PmBtn size="sm" text="Enregistrer" :icon="mdiCheck" :loading="isSavingMember" @click="saveMemberNote(group.dayNum)" />
              </div>
            </div>
            <PmBtn
              v-else-if="isMember && !notesOfDay(group.dayNum).some((n) => n.author.username === currentUsername)"
              variant="text"
              size="sm"
              text="Ajouter ma note"
              :icon="mdiPlus"
              class="note-day__add"
              @click="startMemberEdit(group.dayNum, '')"
            />
          </template>

          <!-- Adresses liées -->
          <div v-if="group.linkedAdresses.length && editingDay !== group.dayNum" class="d-flex flex-wrap ga-2 mb-4">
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

          <NoteDayPhotos
            v-if="group.photos.length"
            :photos="group.photos"
            @open="(index: number) => $emit('open-photo', group.photos, index)"
          />
        </div>
      </section>

      <!-- Photos non datées -->
      <section v-if="undatedPhotos.length > 0" class="note-day note-day--undated">
        <div class="note-day__marker">?</div>
        <div class="note-day__body">
          <header class="note-day__head">
            <div class="note-day__titles">
              <h3 class="note-day__title">Photos non datées</h3>
              <span class="note-day__meta">
                {{ photoCountLabel(undatedPhotos.length) }} · modifiez une photo pour changer sa date
              </span>
            </div>
          </header>
          <NoteDayPhotos
            :photos="undatedPhotos"
            :max-rows="Infinity"
            @open="(index: number) => $emit('open-photo', undatedPhotos, index)"
          />
        </div>
      </section>
    </div>
  </div>

  <!-- Sidebar adresse -->
  <AdresseCardSidebar :adresse="selectedAdresse" :is-own-profile="isOwnProfile" @close="selectedAdresse = null" />
</template>

<script setup lang="ts">
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import NoteDayPhotos from './NoteDayPhotos.vue'
import type { IPhoto } from '@/interfaces/IPhoto'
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
  linkedAdresses?: IAdresse[]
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
const { mobile: smAndDown } = useDisplay()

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

const MONTHS_SHORT_FR = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.']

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
      .map((id) => props.linkedAdresses?.find((a) => a.id === id) ?? ownAdresses.value?.find((a) => a.id === id))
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
  ownAdresses.value?.find((a) => a.id === id)?.title ?? props.linkedAdresses?.find((a) => a.id === id)?.title ?? String(id)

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
  const dayAdresses: Record<number, number[]> = { ...props.voyageInfo.dayAdresses }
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
const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)
const photoCountLabel = (count: number) => (count > 1 ? `${count} photos` : `${count} photo`)

// Ligne discrète sous le titre du jour : « 12 photos · 2 adresses ».
const dayMeta = (group: DayGroup): string => {
  const parts: string[] = []
  if (group.photos.length) parts.push(photoCountLabel(group.photos.length))
  const adresses = group.linkedAdresses.length
  if (adresses) parts.push(adresses > 1 ? `${adresses} adresses` : "1 adresse")
  return parts.length ? parts.join(" · ") : "Aucune photo ce jour"
}

// Jour sans rien à montrer (ni note, ni photo, ni adresse) : pastille en creux et bloc resserré.
const isQuietDay = (group: DayGroup) =>
  !group.note &&
  !group.photos.length &&
  !group.linkedAdresses.length &&
  !notesOfDay(group.dayNum).length &&
  editingDay.value !== group.dayNum &&
  editingMemberDay.value !== group.dayNum
</script>

<style scoped>
.notes-view {
  margin-top: 28px;
}

/* Frise « carnet de voyage » : colonne de la pastille (fil vertical) + contenu du jour. Plus de
   carte ombrée par jour — la frise suffit à séparer les jours, rendu plus léger et cohérent avec la
   grille de l'onglet Photos. */
.notes-timeline {
  display: flex;
  flex-direction: column;
}

.note-day {
  position: relative;
  display: grid;
  grid-template-columns: 44px minmax(0, 1fr);
  column-gap: 24px;
  padding-bottom: 44px;
}

/* Fil : d'une pastille à la suivante, absent sous le dernier jour. */
.note-day::before {
  content: '';
  position: absolute;
  top: 52px;
  bottom: 8px;
  left: 21px;
  width: 2px;
  border-radius: var(--pm-radius-pill);
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-12));
}

.note-day:last-child::before {
  display: none;
}

.note-day__marker {
  display: flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  width: 44px;
  height: 44px;
  border-radius: 50%;
  background: rgb(var(--v-theme-primary));
  box-shadow: var(--pm-shadow-primary);
  color: rgb(var(--v-theme-pmWhite));
  font-size: var(--pm-text-lg);
  font-weight: 800;
  line-height: 1;
}

/* Album long : jour du mois + mois abrégé en dessous. */
.note-day__marker--dated {
  flex-direction: column;
  gap: 2px;
}

.note-day__marker-month {
  font-size: var(--pm-text-2xs);
  font-weight: 600;
}

/* Jour sans note, photo ni adresse, et photos non datées : pastille en creux, bloc resserré. */
.note-day--quiet,
.note-day--undated {
  --marker-ink: rgba(var(--v-theme-on-surface), var(--pm-alpha-50));
}

.note-day--quiet .note-day__marker,
.note-day--undated .note-day__marker {
  border: 2px solid rgba(var(--v-theme-on-surface), var(--pm-alpha-18));
  background: rgb(var(--v-theme-surface));
  box-shadow: none;
  color: var(--marker-ink);
}

.note-day--quiet {
  padding-bottom: 28px;
}

.note-day--quiet .note-day__title {
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

.note-day__body {
  min-width: 0;
}

.note-day__head {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  min-height: 44px;
  margin-bottom: 14px;
}

.note-day__titles {
  display: flex;
  flex: 1;
  flex-wrap: wrap;
  align-items: baseline;
  column-gap: 12px;
  row-gap: 2px;
  min-width: 0;
  padding-top: 6px;
}

.note-day__title {
  margin: 0;
  font-size: var(--pm-text-2xl);
  font-weight: 800;
  line-height: 1.2;
  color: rgb(var(--v-theme-on-surface));
}

.note-day__date {
  font-size: var(--pm-text-md);
  font-weight: 600;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

.note-day__meta {
  flex-basis: 100%;
  font-size: var(--pm-text-xs);
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

.note-day__add {
  margin-bottom: 12px;
}

/* La note est la vedette du jour : texte courant plus grand, largeur de lecture confortable, sans
   encadré. */
.note-entry {
  margin-bottom: 16px;
}

.note-text {
  max-width: 72ch;
  margin: 0;
  white-space: pre-wrap;
  font-size: var(--pm-text-lg);
  line-height: 1.7;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-90));
}

.note-editable {
  cursor: text;
  margin-left: -10px;
  padding: 4px 10px;
  border-radius: var(--pm-radius-sm);
  transition: background 0.15s ease;
}

.note-editable:hover {
  background: rgba(var(--v-theme-primary), var(--pm-alpha-8));
}

.note-editor {
  max-width: 760px;
  margin-bottom: 16px;
}

.note-editor :deep(.v-input) {
  width: 100%;
}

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

/* Mobile : frise resserrée. */
@media (max-width: 559px) {
  .notes-view {
    margin-top: 20px;
  }

  .note-day {
    grid-template-columns: 30px minmax(0, 1fr);
    column-gap: 12px;
    padding-bottom: 32px;
  }

  .note-day::before {
    top: 38px;
    left: 14px;
  }

  .note-day__marker {
    width: 30px;
    height: 30px;
    font-size: var(--pm-text-sm);
  }

  .note-day__marker--dated {
    gap: 0;
  }

  .note-day--quiet {
    padding-bottom: 20px;
  }

  .note-day__head {
    min-height: 30px;
    margin-bottom: 10px;
  }

  .note-day__titles {
    padding-top: 2px;
    column-gap: 8px;
  }

  .note-day__title {
    font-size: var(--pm-text-lg);
  }

  .note-day__date {
    font-size: var(--pm-text-sm);
  }

  .note-text {
    font-size: var(--pm-text-md);
    line-height: 1.6;
  }

  .note-editable {
    margin-left: -6px;
    padding: 2px 6px;
  }
}
</style>
