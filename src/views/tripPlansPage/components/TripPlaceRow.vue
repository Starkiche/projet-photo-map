<template>
  <div class="trip-place" data-tour="trip-plan-place">
    <!-- Adresse d'une étape (« À visiter » ou agenda d'un jour) : poignée pour la glisser, nom, note et
         prix (crayon au bout pour les modifier), billets joints, puis les actions : note + et prix +
         s'il n'y en a pas, trombone pour joindre un billet, supprimer, et ⓘ pour sa fiche. -->
    <div class="trip-place__head">
      <v-icon v-if="canEdit && editing === null" :icon="mdiDrag" size="18" class="trip-place-drag-handle" />
      <!-- Catégorie : pastille cliquable pour la changer. -->
      <v-menu v-if="canEdit" location="bottom start">
        <template #activator="{ props: menuProps }">
          <button
            v-bind="menuProps"
            type="button"
            class="trip-place__type trip-place__type--btn"
            :style="{ background: typeColor(typeConfig.hexColor) }"
            aria-label="Changer la catégorie"
            title="Changer la catégorie"
          >
            <v-icon :icon="typeConfig.icon" size="13" color="pmWhite" />
          </button>
        </template>
        <v-list density="compact" max-height="320">
          <v-list-subheader>Catégorie</v-list-subheader>
          <v-list-item
            v-for="type in TYPES"
            :key="type"
            :title="type"
            :active="place.typeOfAdress[0] === type"
            @click="emit('update', { typeOfAdress: [type] })"
          >
            <template #prepend><v-icon :icon="ADRESSE_TYPE_CONFIG[type].icon" :color="typeColor(ADRESSE_TYPE_CONFIG[type].hexColor)" size="18" /></template>
          </v-list-item>
        </v-list>
      </v-menu>
      <span v-else class="trip-place__type" :style="{ background: typeColor(typeConfig.hexColor) }">
        <v-icon :icon="typeConfig.icon" size="13" color="pmWhite" />
      </span>
      <button type="button" class="trip-place__title" @click="emit('info')">{{ place.title }}</button>
      <!-- Horaire (début – fin) : cliquable pour le modifier. -->
      <button
        v-if="clockLabel && editing !== 'time'"
        type="button"
        class="trip-place__clock"
        :class="{ 'trip-place__clock--static': !canEdit }"
        :disabled="!canEdit"
        title="Modifier l'horaire"
        @click="startClock"
      >
        <v-icon :icon="mdiClockOutline" size="13" />
        {{ clockLabel }}
      </button>
    </div>
    <p v-if="place.addressText" class="trip-place__address">
      <v-icon :icon="mdiMapMarkerOutline" size="13" />
      <span>{{ place.addressText }}</span>
    </p>

    <!-- Note et prix : crayon au bout pour les modifier. -->
    <div v-if="place.noteText && editing !== 'note'" class="trip-place__note">
      <span class="trip-place__note-text">{{ place.noteText }}</span>
      <button v-if="canEdit" type="button" class="trip-place__edit" aria-label="Modifier la note" title="Modifier la note" @click="startNote">
        <v-icon :icon="mdiPencilOutline" size="14" />
      </button>
    </div>
    <div v-if="place.amount && editing !== 'price'" class="trip-place__price">
      <v-icon :icon="mdiCashMultiple" size="14" />
      <span>{{ formatTripPrice(place.amount, place.currency, place.priceMode, place.payerParticipantIds, participants) }}</span>
      <button v-if="canEdit" type="button" class="trip-place__edit" aria-label="Modifier le prix" title="Modifier le prix" @click="startPrice">
        <v-icon :icon="mdiPencilOutline" size="14" />
      </button>
    </div>
    <!-- Qui vient (« J'y vais »). -->
    <TripParticipants
      kind="place"
      :id="place.id"
      :participant-ids="place.payerParticipantIds"
      :participants="participants"
      :can-edit="canEdit"
      :empty-label="place.amount && place.priceMode === 'total' ? 'Tout le monde' : undefined"
    />
    <!-- Billets joints (entrée d'un musée…). -->
    <TripFileChips v-if="place.files.length" kind="place" :owner-id="place.id" :files="place.files" :participants="participants" :can-edit="canEdit" />

    <!-- Note -->
    <div v-if="editing === 'note'" class="trip-place__form">
      <BaseInputTextarea
        v-model="draftNoteText"
        label="Note"
        placeholder="Réservation, horaires, à ne pas manquer…"
        persistent-placeholder
        :max-length="NOTE_MAX_LENGTH"
        :max-lines="NOTE_MAX_LINES"
      />
      <div class="trip-place__form-actions">
        <BaseBtnPrimary text="Annuler" variant="text" size="small" @click="editing = null" />
        <BaseBtnPrimary text="Valider" size="small" @click="saveNote" />
      </div>
    </div>

    <!-- Horaire : heure de début et de fin (facultatives). Une heure de début range l'adresse dans le
         bon moment de la journée. -->
    <div v-else-if="editing === 'time'" class="trip-place__form">
      <div class="trip-place__times">
        <TripTimeSelect v-model="draftStart" label="Début" density="compact" hide-details />
        <TripTimeSelect v-model="draftEnd" label="Fin" density="compact" hide-details />
      </div>
      <p v-if="timeError" class="trip-place__time-error">{{ timeError }}</p>
      <div class="trip-place__form-actions">
        <BaseBtnPrimary text="Annuler" variant="text" size="small" @click="editing = null" />
        <BaseBtnPrimary text="Valider" size="small" :disabled="!!timeError" @click="saveTime" />
      </div>
    </div>

    <!-- Prix -->
    <div v-else-if="editing === 'price'" class="trip-place__form">
      <div class="price-mode">
        <button type="button" class="price-mode__btn" :class="{ 'price-mode__btn--active': draftPriceMode === 'per_person' }" @click="draftPriceMode = 'per_person'">
          Par personne
        </button>
        <button type="button" class="price-mode__btn" :class="{ 'price-mode__btn--active': draftPriceMode === 'total' }" @click="draftPriceMode = 'total'">
          Total
        </button>
      </div>
      <div class="d-flex align-center ga-2 flex-wrap mt-2">
        <BaseInputTextFields
          v-model.number="draftAmount"
          type="number"
          min="0"
          :label="draftPriceMode === 'per_person' ? 'Prix par personne' : 'Prix total'"
          density="compact"
          hide-details
          style="max-width: 150px"
        />
        <v-select v-model="draftCurrency" :items="TRIP_CURRENCY_OPTIONS" density="compact" hide-details style="max-width: 90px" />
      </div>
      <p class="price-mode__hint">
        {{ draftPriceMode === 'per_person' ? 'Chaque personne inscrite paie ce prix.' : 'Partagé entre les personnes inscrites (tout le monde si personne).' }}
      </p>
      <div class="trip-place__form-actions">
        <BaseBtnPrimary text="Annuler" variant="text" size="small" @click="editing = null" />
        <BaseBtnPrimary text="Valider" size="small" @click="savePrice" />
      </div>
    </div>

    <!-- Actions : ajouter une note / un prix s'il n'y en a pas (icône + « + »), supprimer, ⓘ. -->
    <div v-else class="trip-place__actions">
      <template v-if="canEdit">
        <button v-if="!place.noteText" type="button" class="trip-place__add" aria-label="Ajouter une note" title="Ajouter une note" @click="startNote">
          <v-icon :icon="mdiNoteTextOutline" size="17" />
          <v-icon :icon="mdiPlus" size="12" class="trip-place__add-plus" />
        </button>
        <button v-if="!clockLabel && place.dayDate" type="button" class="trip-place__add" aria-label="Ajouter un horaire" title="Ajouter un horaire" @click="startClock">
          <v-icon :icon="mdiClockOutline" size="17" />
          <v-icon :icon="mdiPlus" size="12" class="trip-place__add-plus" />
        </button>
        <button v-if="!place.amount" type="button" class="trip-place__add" aria-label="Ajouter un prix" title="Ajouter un prix" @click="startPrice">
          <v-icon :icon="mdiCurrencyEur" size="17" />
          <v-icon :icon="mdiPlus" size="12" class="trip-place__add-plus" />
        </button>
        <TripFileAttach kind="place" :owner-id="place.id" :files-count="place.files.length" :participants="participants" icon-only />
      </template>
      <!-- Icônes seules, toujours ensemble à droite. -->
      <span class="trip-place__icons">
        <button
          v-if="canEdit"
          type="button"
          class="trip-place__action trip-place__action--danger"
          aria-label="Supprimer l'adresse"
          title="Supprimer"
          @click="emit('remove')"
        >
          <v-icon :icon="mdiTrashCanOutline" size="16" />
        </button>
        <button type="button" class="trip-place__action" aria-label="Détail de l'adresse" title="Détail" @click="emit('info')">
          <v-icon :icon="mdiInformationOutline" size="17" />
        </button>
      </span>
    </div>
  </div>
</template>

<script setup lang="ts">
import BaseInputTextarea from '@/components/ui-kit/form/BaseInputTextarea.vue'
import BaseInputTextFields from '@/components/ui-kit/form/BaseInputTextFields.vue'
import { ADRESSE_TYPE_CONFIG, getAdresseTypeConfig } from '@/views/adressesPage/adresseTypeConfig'
import { ADRESSE_TYPE, type IAdresseType } from '@/views/adressesPage/interfaces/IAdresseType'
import { TRIP_CURRENCY_OPTIONS, type ITripParticipant, type ITripPlace, type ITripPriceMode, type ITripTimeOfDay } from '@/views/tripPlansPage/interfaces/ITripPlan'
import { formatTripPrice } from '@/views/tripPlansPage/tripPrice'
import TripFileAttach from './TripFileAttach.vue'
import TripFileChips from './TripFileChips.vue'
import TripParticipants from './TripParticipants.vue'
import TripTimeSelect from './TripTimeSelect.vue'
import { clockPlusOneHour, formatClockRange, timeOfDayFromClock } from '@/views/tripPlansPage/tripTimeOfDay'
import {
  mdiCashMultiple,
  mdiClockOutline,
  mdiCurrencyEur,
  mdiDrag,
  mdiInformationOutline,
  mdiMapMarkerOutline,
  mdiNoteTextOutline,
  mdiPencilOutline,
  mdiPlus,
  mdiTrashCanOutline
} from '@mdi/js'
import { computed, ref, watch } from 'vue'
import { PALETTE } from '@/assets/styles/palette'

// Assez pour une vraie note, sans dépasser 3 lignes dans une carte étroite.
const NOTE_MAX_LENGTH = 150
const NOTE_MAX_LINES = 3

const props = defineProps<{ place: ITripPlace; participants: ITripParticipant[]; canEdit: boolean }>()
const emit = defineEmits<{
  update: [data: { noteText?: string; amount?: number | null; currency?: string; priceMode?: ITripPriceMode; timeOfDay?: ITripTimeOfDay; typeOfAdress?: string[]; startTime?: string | null; endTime?: string | null }]
  remove: []
  // Fiche de l'adresse (panneau de détail, cf. TripPlanDetailPage.vue).
  info: []
}>()

const TYPES = Object.values(ADRESSE_TYPE)
// Noir (« Ville/Village ») adouci, comme ailleurs.
const typeColor = (hex: string) => (hex === PALETTE.pmBlack ? PALETTE.pmSlate : hex)
const typeConfig = computed(() => getAdresseTypeConfig(props.place.typeOfAdress[0] as IAdresseType | undefined))

const editing = ref<'note' | 'price' | 'time' | null>(null)
const draftStart = ref('')
const draftEnd = ref('')

// Heure de début choisie sans heure de fin : fin proposée à début + 1 h (modifiable ensuite).
watch(draftStart, (start) => {
  if (start && !draftEnd.value) draftEnd.value = clockPlusOneHour(start) ?? ''
})
const draftNoteText = ref('')
const draftAmount = ref<number | null>(null)
const draftCurrency = ref('EUR')
const draftPriceMode = ref<ITripPriceMode>('per_person')

const startNote = () => {
  draftNoteText.value = props.place.noteText ?? ''
  editing.value = 'note'
}

const startPrice = () => {
  draftAmount.value = props.place.amount ?? null
  draftCurrency.value = props.place.currency
  // Pas encore de prix : « par personne » par défaut (une adresse ajoutée avant les prix par personne
  // est lue comme « total »).
  draftPriceMode.value = props.place.amount ? props.place.priceMode : 'per_person'
  editing.value = 'price'
}

const clockLabel = computed(() => formatClockRange(props.place.startTime, props.place.endTime))

const startClock = () => {
  draftStart.value = props.place.startTime ?? ''
  draftEnd.value = props.place.endTime ?? ''
  editing.value = 'time'
}

// « HH:MM » se comparent comme des chaînes.
const timeError = computed(() =>
  draftStart.value && draftEnd.value && draftEnd.value <= draftStart.value ? 'La fin doit être après le début.' : ''
)

const saveTime = () => {
  emit('update', {
    startTime: draftStart.value || null,
    endTime: draftEnd.value || null,
    // Rangée dans le moment de son heure de début (sur un jour seulement).
    ...(draftStart.value && props.place.dayDate ? { timeOfDay: timeOfDayFromClock(draftStart.value) } : {})
  })
  editing.value = null
}

const saveNote = () => {
  emit('update', { noteText: draftNoteText.value })
  editing.value = null
}

const savePrice = () => {
  emit('update', {
    amount: draftAmount.value !== null && draftAmount.value !== ('' as unknown) ? Math.max(0, Number(draftAmount.value)) : null,
    currency: draftCurrency.value,
    priceMode: draftPriceMode.value
  })
  editing.value = null
}
</script>

<style scoped>
.trip-place {
  padding: 8px 10px;
  border-radius: var(--pm-radius-md);
  background: rgb(var(--v-theme-surface));
  border: 1px solid rgba(var(--v-border-color), 0.12);
  box-shadow: var(--pm-shadow-sm);
}

.trip-place__head {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.trip-place-drag-handle {
  flex-shrink: 0;
  cursor: grab;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-50));
}

.trip-place__type {
  flex-shrink: 0;
  display: grid;
  place-items: center;
  width: 22px;
  height: 22px;
  border-radius: 50%;
}

.trip-place__type--btn {
  border: none;
  padding: 0;
  cursor: pointer;
}

.trip-place__type--btn:hover {
  box-shadow: var(--pm-ring-focus);
}

.trip-place__title {
  min-width: 0;
  padding: 0;
  border: none;
  background: none;
  color: inherit;
  font-size: var(--pm-text-md);
  font-weight: 700;
  text-align: left;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  cursor: pointer;
}

.trip-place__clock {
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  gap: 3px;
  margin-left: auto;
  padding: 2px 8px;
  border: none;
  border-radius: var(--pm-radius-pill);
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
  color: rgb(var(--v-theme-primary));
  font-size: var(--pm-text-xs);
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  cursor: pointer;
}

.trip-place__clock:hover:not(:disabled) {
  background: rgba(var(--v-theme-primary), var(--pm-alpha-18));
}

.trip-place__clock--static {
  cursor: default;
}

.trip-place__times {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

.trip-place__time-error {
  margin: 6px 0 0;
  font-size: var(--pm-text-xs);
  color: rgb(var(--v-theme-error));
}

.trip-place__address {
  display: flex;
  align-items: center;
  gap: 3px;
  margin: 2px 0 0 28px;
  font-size: var(--pm-text-xs);
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.trip-place__title:hover {
  text-decoration: underline;
}

.trip-place__note {
  display: flex;
  align-items: flex-start;
  gap: 4px;
  margin: 6px 0 0;
  padding: 6px 4px 6px 8px;
  border-radius: var(--pm-radius-sm);
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-4));
  font-size: var(--pm-text-xs);
  line-height: 1.4;
}

.trip-place__note-text {
  flex: 1;
  min-width: 0;
  white-space: pre-line;
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

/* Crayon au bout de la note / du prix. */
.trip-place__edit {
  flex-shrink: 0;
  display: grid;
  place-items: center;
  width: 22px;
  height: 22px;
  border: none;
  border-radius: 50%;
  background: none;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
  cursor: pointer;
}

.trip-place__edit:hover {
  color: rgb(var(--v-theme-primary));
  background: rgba(var(--v-theme-primary), var(--pm-alpha-8));
}

/* Ajouter une note / un prix : icône + petit « + ». */
.trip-place__add {
  position: relative;
  display: inline-grid;
  place-items: center;
  width: 30px;
  height: 26px;
  border: 1px dashed rgba(var(--v-border-color), 0.4);
  border-radius: var(--pm-radius-sm);
  background: none;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
  cursor: pointer;
}

.trip-place__add:hover {
  border-color: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-primary));
}

.trip-place__add-plus {
  position: absolute;
  right: -5px;
  top: -5px;
  border-radius: 50%;
  background: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-pmWhite)) !important;
}

.trip-place__price {
  display: flex;
  align-items: center;
  gap: 4px;
  margin: 6px 0 0;
  font-size: var(--pm-text-xs);
  font-weight: 600;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-75));
}

.price-mode {
  display: inline-flex;
  gap: 2px;
  padding: 3px;
  border-radius: var(--pm-radius-pill);
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
}

.price-mode__btn {
  padding: 4px 12px;
  border: none;
  border-radius: var(--pm-radius-pill);
  background: none;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-75));
  font-size: var(--pm-text-xs);
  font-weight: 700;
  cursor: pointer;
}

.price-mode__btn--active {
  background: rgb(var(--v-theme-surface));
  color: rgb(var(--v-theme-primary));
  box-shadow: var(--pm-shadow-sm);
}

.price-mode__hint {
  margin: 6px 0 0;
  font-size: var(--pm-text-xs);
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

.trip-place__form {
  margin-top: 8px;
}

.trip-place__form-actions {
  display: flex;
  justify-content: flex-end;
  gap: 6px;
  margin-top: 6px;
}

.trip-place__actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 2px 10px;
  margin-top: 6px;
}

.trip-place__action {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 0;
  border: none;
  background: none;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
  font-size: var(--pm-text-xs);
  font-weight: 600;
  cursor: pointer;
}

.trip-place__action:hover {
  color: rgb(var(--v-theme-primary));
}

.trip-place__action--danger:hover {
  color: rgb(var(--v-theme-error));
}

/* Icônes seules (supprimer, ⓘ) regroupées à droite. */
.trip-place__icons {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  margin-left: auto;
}
</style>
