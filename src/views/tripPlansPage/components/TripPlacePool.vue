<template>
  <section class="place-pool" data-tour="trip-plan-pool">
    <!-- « À visiter » d'une étape : billets et adresses pas encore placés dans un jour (PC : panneau de
         droite, à côté de l'itinéraire ; mobile : en haut de l'étape). On les ajoute ici (billet,
         recherche, adresses conseillées par catégorie), puis on les glisse dans l'agenda des jours. -->
    <header class="place-pool__head">
      <span class="place-pool__title">
        <v-icon :icon="mdiStarFourPointsOutline" size="16" />
        À visiter
        <span v-if="places.length + tickets.length" class="place-pool__count">{{ places.length + tickets.length }}</span>
      </span>
      <span v-if="hasDays && places.length + tickets.length" class="place-pool__hint">Glissez-les dans les jours</span>
    </header>

    <!-- Billets et adresses pas encore placés, dans l'ordre choisi. -->
    <draggable
      :model-value="entries"
      :item-key="agendaEntryKey"
      :handle="AGENDA_HANDLE"
      :group="{ name: agendaGroup(itemId), put: acceptsEntry }"
      class="place-pool__list"
      :class="{ 'place-pool__list--empty': !entries.length }"
      :animation="200"
      :disabled="!canEdit"
      @change="onChange"
    >
      <template #item="{ element }">
        <TripPlaceRow
          v-if="element.kind === 'place'"
          :place="element.place"
          :participants="participants"
          :can-edit="canEdit"
          @update="(data) => emit('update-place', element.id, data)"
          @remove="emit('remove-place', element.id)"
          @info="emit('place-info', element.place)"
        />
        <TripTicketRow
          v-else
          :ticket="element.ticket"
          :participants="participants"
          :can-edit="canEdit"
          @update="(data) => emit('update-ticket', element.id, data)"
          @remove="emit('remove-ticket', element.id)"
        />
      </template>
    </draggable>

    <template v-if="canEdit">
      <div class="place-pool__add">
        <BaseInputTextFields
          v-model="query"
          data-tour="trip-plan-search"
          label="Ajouter une adresse à visiter"
          placeholder="Ex : Musée Égyptien, restaurant, hôtel…"
          :prepend-inner-icon="mdiMagnify"
          density="compact"
          hide-details
          class="flex-grow-1"
        />
        <PmBtn variant="outline" :icon="mdiTicketOutline" class="place-pool__add-ticket" @click="emit('add-ticket')">
          Billet
        </PmBtn>
      </div>
      <div v-if="isSearching" class="d-flex justify-center py-2">
        <v-progress-circular indeterminate color="primary" size="20" />
      </div>
      <div v-else-if="results.length" class="place-pool__results">
        <button v-for="result in results" :key="`${result.latitude}-${result.longitude}`" type="button" class="place-pool__result" @click="addResult(result)">
          <v-icon :icon="mdiPlus" size="16" />
          <span class="place-pool__result-text">
            <span class="place-pool__result-title">{{ result.title }}</span>
            <span class="place-pool__result-place">{{ result.locationName }}</span>
          </span>
        </button>
      </div>

      <!-- Pas trouvée par la recherche : nom + catégorie + adresse (facultative). -->
      <button v-if="!manualOpen" type="button" class="place-pool__manual-link" @click="openManual">
        <v-icon :icon="mdiPencilPlusOutline" size="16" />
        Pas dans la liste ? Ajouter à la main
      </button>
      <div v-else class="place-pool__manual">
        <BaseInputTextFields v-model="manualTitle" label="Nom" density="compact" hide-details autofocus />
        <v-select v-model="manualType" :items="TYPE_ITEMS" label="Catégorie" density="compact" hide-details>
          <template #selection="{ item }">
            <v-icon :icon="item.icon" :color="item.color" size="16" class="mr-2" />{{ item.title }}
          </template>
          <template #item="{ props: itemProps, item }">
            <v-list-item v-bind="itemProps">
              <template #prepend><v-icon :icon="item.icon" :color="item.color" size="18" /></template>
            </v-list-item>
          </template>
        </v-select>
        <BaseInputTextFields v-model="manualAddress" label="Adresse (facultative)" placeholder="Pour la placer sur la carte" persistent-placeholder density="compact" hide-details />
        <div class="place-pool__manual-actions">
          <PmBtn variant="text" size="sm" text="Annuler" @click="manualOpen = false" />
          <PmBtn size="sm" text="Ajouter" :disabled="!manualTitle.trim()" :loading="isAddingManual" @click="addManual" />
        </div>
      </div>

    </template>

    <div class="place-pool__recos">
      <span class="place-pool__sub">Adresses conseillées</span>
      <TripRecommendationRows
        :stage-title="stageTitle"
        :recommended-places="recommendedPlaces"
        :added-places="allPlaces"
        :can-edit="canEdit"
        @add="addRecommended"
        @info="(rec) => emit('recommendation-info', rec)"
      />
    </div>
  </section>
</template>

<script setup lang="ts">
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import BaseInputTextFields from '@/components/ui-kit/form/BaseInputTextFields.vue'
import { useSearchPlaces } from '@/composables/adresses/useSearchPlaces'
import type { GeocodeResult } from '@/services/geocodeService'
import type { ITripParticipant, ITripPlace, ITripRecommendedPlace, ITripTicket, ITripTimeOfDay } from '@/views/tripPlansPage/interfaces/ITripPlan'
import {
  AGENDA_HANDLE,
  TRIP_AGENDA_KEY,
  agendaEntryKey,
  agendaGroup,
  handleAgendaChange,
  acceptsEntry,
  toAgendaEntries,
  type AgendaChange
} from '@/views/tripPlansPage/tripAgenda'
import { mdiMagnify, mdiPencilPlusOutline, mdiPlus, mdiStarFourPointsOutline, mdiTicketOutline } from '@mdi/js'
import { ADRESSE_TYPE } from '@/views/adressesPage/interfaces/IAdresseType'
import { ADRESSE_TYPE_CONFIG } from '@/views/adressesPage/adresseTypeConfig'
import { searchPlaces } from '@/services/geocodeService'
import useToast from '@/composables/utils/useToast'
import { computed, inject, ref, watch } from 'vue'
import draggable from 'vuedraggable'
import TripPlaceRow from './TripPlaceRow.vue'
import TripRecommendationRows from './TripRecommendationRows.vue'
import TripTicketRow from './TripTicketRow.vue'
import { PALETTE } from '@/assets/styles/palette'

const props = defineProps<{
  itemId: number
  stageTitle: string
  places: ITripPlace[]
  tickets: ITripTicket[]
  // Toutes les adresses de l'étape (pour ne plus recommander celles déjà ajoutées).
  allPlaces: ITripPlace[]
  participants: ITripParticipant[]
  canEdit: boolean
  hasDays: boolean
  recommendedPlaces: ITripRecommendedPlace[]
}>()

const emit = defineEmits<{
  'add-place': [data: { addressId?: number; title: string; latitude?: number; longitude?: number; addressText?: string; photoUrl?: string; typeOfAdress?: string[] }]
  'update-place': [placeId: number, data: { noteText?: string; amount?: number | null; currency?: string; payerParticipantIds?: number[]; priceMode?: 'per_person' | 'total'; timeOfDay?: ITripTimeOfDay; typeOfAdress?: string[]; startTime?: string | null; endTime?: string | null }]
  'remove-place': [placeId: number]
  'place-info': [place: ITripPlace]
  'recommendation-info': [rec: ITripRecommendedPlace]
  'add-ticket': []
  'update-ticket': [ticketId: number, data: Record<string, unknown>]
  'remove-ticket': [ticketId: number]
}>()


// « À visiter » : billets et adresses mêlés, dans leur ordre.
const entries = computed(() => toAgendaEntries(props.places, props.tickets))
const agenda = inject(TRIP_AGENDA_KEY, null)
const onChange = (change: AgendaChange) =>
  handleAgendaChange(
    entries.value,
    change,
    (entry, ordered) => agenda?.move(props.itemId, entry, { dayDate: null, timeOfDay: null }, ordered),
    (ordered) => agenda?.reorder(props.itemId, ordered)
  )


// ─── Recherche d'une adresse à ajouter (geocode) ─────
const { search, isLoading: isSearching } = useSearchPlaces()
const query = ref('')
const results = ref<GeocodeResult[]>([])
let debounce: ReturnType<typeof setTimeout> | undefined
watch(query, (value) => {
  if (debounce) clearTimeout(debounce)
  const trimmed = value.trim()
  if (trimmed.length < 3) {
    results.value = []
    return
  }
  debounce = setTimeout(async () => {
    results.value = (await search(trimmed)).slice(0, 6)
  }, 400)
})

const addResult = (result: GeocodeResult) => {
  emit('add-place', { title: result.title, latitude: result.latitude, longitude: result.longitude, typeOfAdress: result.typeOfAdress })
  query.value = ''
  results.value = []
}

// ─── Ajout à la main ─────
const TYPE_ITEMS = Object.values(ADRESSE_TYPE).map((type) => ({
  title: type,
  value: type,
  icon: ADRESSE_TYPE_CONFIG[type].icon,
  color: ADRESSE_TYPE_CONFIG[type].hexColor === PALETTE.pmBlack ? PALETTE.pmSlate : ADRESSE_TYPE_CONFIG[type].hexColor
}))
const toast = useToast()
const manualOpen = ref(false)
const manualTitle = ref('')
const manualType = ref<ADRESSE_TYPE>(ADRESSE_TYPE.A_VISITER)
const manualAddress = ref('')
const isAddingManual = ref(false)

const openManual = () => {
  manualTitle.value = query.value.trim()
  manualType.value = ADRESSE_TYPE.A_VISITER
  manualAddress.value = ''
  manualOpen.value = true
}

// Adresse donnée : placée sur la carte si elle est trouvée ; sinon ajoutée quand même, sans position.
const addManual = async () => {
  const title = manualTitle.value.trim()
  if (!title) return
  const addressText = manualAddress.value.trim()
  isAddingManual.value = true
  try {
    const found = addressText ? (await searchPlaces(addressText).catch(() => []))[0] : undefined
    if (addressText && !found) toast.displayError({ message: 'Adresse introuvable : ajoutée sans position sur la carte.' })
    emit('add-place', {
      title,
      typeOfAdress: [manualType.value],
      ...(addressText ? { addressText } : {}),
      ...(found ? { latitude: found.latitude, longitude: found.longitude } : {})
    })
    manualOpen.value = false
    query.value = ''
    results.value = []
  } finally {
    isAddingManual.value = false
  }
}

const addRecommended = (rec: ITripRecommendedPlace) => {
  emit('add-place', {
    addressId: rec.addressId,
    title: rec.title,
    latitude: rec.latitude,
    longitude: rec.longitude,
    photoUrl: rec.photoUrl,
    typeOfAdress: rec.typeOfAdress
  })
}
</script>

<style scoped>
.place-pool {
  padding: 12px;
  border-radius: var(--pm-radius-lg);
  background: rgba(var(--v-theme-primary), var(--pm-alpha-4));
  border: 1px dashed rgba(var(--v-theme-primary), var(--pm-alpha-35));
}

.place-pool__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 8px;
}

.place-pool__title {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: var(--pm-text-md);
  font-weight: 800;
}

.place-pool__title .v-icon {
  color: rgb(var(--v-theme-primaryText));
}

.place-pool__count {
  padding: 0 7px;
  border-radius: var(--pm-radius-pill);
  font-size: var(--pm-text-xs);
  color: rgb(var(--v-theme-pmWhite));
  background: rgb(var(--v-theme-primary));
}

.place-pool__hint {
  font-size: var(--pm-text-xs);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.place-pool__list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

/* Liste vide : zone de dépôt visible (pour y remettre une adresse depuis un jour). */
.place-pool__list--empty {
  min-height: 44px;
  border-radius: var(--pm-radius-md);
  border: 1px dashed rgba(var(--v-border-color), 0.35);
}

.place-pool__list--empty:empty::before {
  content: 'Ajoutez ici les adresses à voir pendant cette étape';
  display: block;
  padding: 12px;
  text-align: center;
  font-size: var(--pm-text-sm);
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

.place-pool__add {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 12px;
}

.place-pool__manual-link {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  margin-top: 8px;
  padding: 0;
  border: none;
  background: none;
  color: rgb(var(--v-theme-primaryText));
  font-size: var(--pm-text-xs);
  font-weight: 700;
  cursor: pointer;
}

.place-pool__manual-link:hover {
  text-decoration: underline;
}

.place-pool__manual {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 10px;
  padding: 10px;
  border-radius: var(--pm-radius-md);
  background: rgb(var(--v-theme-surface));
  border: 1px solid rgba(var(--v-border-color), 0.12);
}

.place-pool__manual-actions {
  display: flex;
  justify-content: flex-end;
  gap: 6px;
}

.place-pool__add-ticket {
  flex-shrink: 0;
  height: 40px !important;
}

.place-pool__results {
  display: flex;
  flex-direction: column;
  margin-top: 6px;
  overflow: hidden;
  border-radius: var(--pm-radius-md);
  border: 1px solid rgba(var(--v-border-color), 0.15);
  background: rgb(var(--v-theme-surface));
}

.place-pool__result {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 12px;
  border: none;
  background: none;
  color: inherit;
  text-align: left;
  cursor: pointer;
}

.place-pool__result + .place-pool__result {
  border-top: 1px solid rgba(var(--v-border-color), 0.1);
}

.place-pool__result:hover {
  background: rgba(var(--v-theme-primary), var(--pm-alpha-8));
}

.place-pool__result .v-icon {
  color: rgb(var(--v-theme-primaryText));
}

.place-pool__result-text {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.place-pool__result-title {
  font-size: var(--pm-text-md);
  font-weight: 700;
}

.place-pool__result-place {
  font-size: var(--pm-text-xs);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.place-pool__sub {
  display: block;
  margin-bottom: 10px;
  font-size: var(--pm-text-xs);
  font-weight: 800;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

.place-pool__recos {
  margin-top: 16px;
  padding-top: 14px;
  border-top: 1px solid rgba(var(--v-border-color), 0.12);
}
</style>
