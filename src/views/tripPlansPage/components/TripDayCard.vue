<template>
  <div class="trip-day-card">
    <BaseTypography :text="dayLabel" :variant="ITypographyVariant.body1" class="font-weight-semiBold mb-2" />

    <!-- Billets : uniquement pour un vrai jour calendaire (dayDate non nul) — trip_tickets exige un
         jour, contrairement aux lieux qui peuvent rester "non classés" (migration). -->
    <div v-if="dayDate" class="trip-day-card__section mb-3">
      <div class="d-flex align-center justify-space-between mb-1">
        <BaseTypography text="Billets" :variant="ITypographyVariant.caption" class="font-weight-semiBold text-medium-emphasis" />
        <v-btn v-if="canEdit" size="x-small" variant="text" :prepend-icon="mdiPlus" text="Ajouter un billet" @click="emit('add-ticket', dayDate)" />
      </div>
      <draggable
        v-if="tickets.length"
        :model-value="tickets"
        item-key="id"
        handle=".trip-ticket-drag-handle"
        class="d-flex flex-column ga-2"
        :animation="200"
        :disabled="!canEdit"
        @update:model-value="onReorderTickets"
      >
        <template #item="{ element: ticket }">
          <TripTicketRow
            :ticket="ticket"
            :participants="participants"
            :can-edit="canEdit"
            @update="(data) => emit('update-ticket', ticket.id, data)"
            @remove="emit('remove-ticket', ticket.id)"
          />
        </template>
      </draggable>
    </div>

    <!-- 5 créneaux fixes (demande explicite), affichés seulement s'ils contiennent au moins une
         adresse — un créneau vide n'a rien à montrer ; on peut quand même y ajouter une adresse via
         le sélecteur "Moment" plus bas, ce qui le fait alors apparaître. -->
    <div v-for="slot in TIME_OF_DAY_OPTIONS" :key="slot.value">
      <div v-if="placesBySlot[slot.value]!.length" class="trip-day-card__section mb-3">
        <div class="d-flex align-center ga-1 mb-1">
          <v-icon :icon="slot.icon" size="15" color="grey" />
          <BaseTypography :text="slot.label" :variant="ITypographyVariant.caption" class="font-weight-semiBold text-medium-emphasis" />
        </div>
        <draggable
          :model-value="placesBySlot[slot.value]"
          item-key="id"
          handle=".trip-place-drag-handle"
          class="d-flex flex-column ga-2"
          :animation="200"
          :disabled="!canEdit"
          @update:model-value="(order: ITripPlace[]) => onReorderSlot(slot.value, order)"
        >
          <template #item="{ element: place }">
            <TripPlaceRow
              :place="place"
              :participants="participants"
              :can-edit="canEdit"
              @update="(data) => emit('update-place', place.id, data)"
              @remove="emit('remove-place', place.id)"
              @focus="(lat, lng, dayDate) => emit('focus-place', lat, lng, dayDate)"
              @detail="(addressId) => emit('detail', addressId)"
            />
          </template>
        </draggable>
      </div>
    </div>

    <template v-if="canEdit">
      <div class="d-flex ga-2 align-end flex-wrap mb-2">
        <BaseInputTextFields
          v-model="placeSearchQuery"
          data-tour="trip-plan-search"
          label="Ajouter un lieu"
          placeholder="Ex : Musée Égyptien"
          :prepend-inner-icon="mdiMagnify"
          density="compact"
          hide-details
          class="flex-grow-1"
          style="min-width: 160px"
        />
        <v-select
          v-model="addTimeOfDay"
          :items="TIME_OF_DAY_OPTIONS"
          item-title="label"
          item-value="value"
          label="Moment"
          density="compact"
          hide-details
          style="max-width: 140px"
        />
      </div>
      <div v-if="isSearching" class="d-flex justify-center py-2">
        <v-progress-circular indeterminate color="primary" size="20" />
      </div>
      <div v-else-if="placeSearchResults.length" class="d-flex flex-column ga-1 mb-3">
        <v-card
          v-for="result in placeSearchResults"
          :key="`${result.latitude}-${result.longitude}`"
          variant="outlined"
          density="compact"
          class="pa-2 cursor-pointer"
          @click="selectSearchResult(result)"
        >
          <BaseTypography :text="result.title" :variant="ITypographyVariant.body2" class="font-weight-semiBold" />
          <BaseTypography :text="result.locationName" :variant="ITypographyVariant.caption" class="text-medium-emphasis" />
        </v-card>
      </div>

      <div v-if="recommendedPlaces.length" class="mb-2">
        <BaseTypography text="Lieux recommandés" :variant="ITypographyVariant.caption" class="font-weight-semiBold text-medium-emphasis mb-1" />
        <div class="trip-day-card__recommended">
          <div v-for="rec in recommendedPlaces" :key="rec.addressId" class="trip-recommended-card">
            <v-img v-if="rec.photoUrl" :src="rec.photoUrl" height="64" cover class="rounded mb-1" />
            <v-icon
              :icon="getAdresseTypeConfig(rec.typeOfAdress[0] as IAdresseType | undefined).icon"
              size="14"
              :color="getAdresseTypeConfig(rec.typeOfAdress[0] as IAdresseType | undefined).vuetifyColor"
            />
            <BaseTypography
              :text="rec.title"
              :variant="ITypographyVariant.caption"
              class="font-weight-semiBold text-truncate trip-recommended-card__title"
              @click="emit('detail', rec.addressId)"
            />
            <v-btn :icon="mdiPlus" size="x-small" color="primary" variant="elevated" class="trip-recommended-card__add" @click="addRecommended(rec)" />
          </div>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import BaseInputTextFields from '@/components/ui-kit/form/BaseInputTextFields.vue'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import TripPlaceRow from './TripPlaceRow.vue'
import TripTicketRow from './TripTicketRow.vue'
import { useSearchPlaces } from '@/composables/adresses/useSearchPlaces'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import type { GeocodeResult } from '@/services/geocodeService'
import { getAdresseTypeConfig } from '@/views/adressesPage/adresseTypeConfig'
import type { IAdresseType } from '@/views/adressesPage/interfaces/IAdresseType'
import { parseDashDate } from '@/views/tripPlansPage/tripDays'
import { TIME_OF_DAY_OPTIONS } from '@/views/tripPlansPage/tripTimeOfDay'
import type { ITripParticipant, ITripPlace, ITripRecommendedPlace, ITripTicket, ITripTimeOfDay, ITripTransportType } from '@/views/tripPlansPage/interfaces/ITripPlan'
import { mdiMagnify, mdiPlus } from '@mdi/js'
import { format } from 'date-fns'
import { fr } from 'date-fns/locale'
import { computed, ref, watch } from 'vue'
import draggable from 'vuedraggable'

const props = defineProps<{
  // null = bucket "Non classé" (lieux sans jour assigné, migration ou bloc sans dates) — pas un
  // vrai jour calendaire, pas de section billets, les ajouts n'assignent aucun `dayDate`.
  dayDate: string | null
  places: ITripPlace[]
  tickets: ITripTicket[]
  participants: ITripParticipant[]
  canEdit: boolean
  recommendedPlaces: ITripRecommendedPlace[]
}>()

const emit = defineEmits<{
  'add-place': [
    data: { addressId?: number; title: string; latitude: number; longitude: number; photoUrl?: string; typeOfAdress?: string[]; dayDate?: string; timeOfDay?: ITripTimeOfDay }
  ]
  'update-place': [placeId: number, data: { noteText?: string; amount?: number | null; currency?: string; payerParticipantIds?: number[]; timeOfDay?: ITripTimeOfDay }]
  'remove-place': [placeId: number]
  'reorder-places': [orderedIds: number[]]
  'focus-place': [lat: number, lng: number, dayDate?: string]
  'add-ticket': [dayDate: string]
  'update-ticket': [
    ticketId: number,
    data: {
      transportType?: ITripTransportType
      departurePlace?: string
      arrivalPlace?: string
      departureTime?: string
      arrivalTime?: string
      noteText?: string
      amount?: number | null
      currency?: string
      payerParticipantIds?: number[]
    }
  ]
  'remove-ticket': [ticketId: number]
  'reorder-tickets': [orderedIds: number[]]
  detail: [addressId: number]
}>()

const dayLabel = computed(() => {
  if (!props.dayDate) return 'Non classé'
  const date = parseDashDate(props.dayDate.split('-').reverse().join('/'))
  if (!date) return props.dayDate
  const label = format(date, 'EEEE dd MMMM yyyy', { locale: fr })
  return label.charAt(0).toUpperCase() + label.slice(1)
})

const placesBySlot = computed(() => {
  const bySlot: Record<ITripTimeOfDay, ITripPlace[]> = { morning: [], noon: [], afternoon: [], evening: [], night: [] }
  for (const place of props.places) {
    if (place.timeOfDay) bySlot[place.timeOfDay].push(place)
  }
  return bySlot
})

const onReorderSlot = (slot: ITripTimeOfDay, order: ITripPlace[]) => {
  // Les positions des AUTRES créneaux/jours ne sont jamais touchées ici — l'affichage regroupe déjà
  // par (jour, créneau) avant de trier par position, un chevauchement entre groupes est donc sans
  // conséquence (cf. TripBlockCard.vue).
  emit(
    'reorder-places',
    order.map((p) => p.id)
  )
}

const onReorderTickets = (order: ITripTicket[]) => {
  emit(
    'reorder-tickets',
    order.map((t) => t.id)
  )
}

// ─── Recherche de lieu à ajouter (geocode, comme "Ajouter une adresse") ─────
const { search, isLoading: isSearching } = useSearchPlaces()
const placeSearchQuery = ref('')
const placeSearchResults = ref<GeocodeResult[]>([])
const addTimeOfDay = ref<ITripTimeOfDay>('afternoon')
let searchDebounce: ReturnType<typeof setTimeout> | undefined
watch(placeSearchQuery, (value) => {
  if (searchDebounce) clearTimeout(searchDebounce)
  const trimmed = value.trim()
  if (trimmed.length < 3) {
    placeSearchResults.value = []
    return
  }
  searchDebounce = setTimeout(async () => {
    placeSearchResults.value = await search(trimmed)
  }, 400)
})
const selectSearchResult = (result: GeocodeResult) => {
  emit('add-place', {
    title: result.title,
    latitude: result.latitude,
    longitude: result.longitude,
    typeOfAdress: result.typeOfAdress,
    dayDate: props.dayDate ?? undefined,
    timeOfDay: addTimeOfDay.value
  })
  placeSearchQuery.value = ''
  placeSearchResults.value = []
}

const addRecommended = (rec: ITripRecommendedPlace) => {
  emit('add-place', {
    addressId: rec.addressId,
    title: rec.title,
    latitude: rec.latitude,
    longitude: rec.longitude,
    photoUrl: rec.photoUrl,
    typeOfAdress: rec.typeOfAdress,
    dayDate: props.dayDate ?? undefined,
    timeOfDay: addTimeOfDay.value
  })
}
</script>

<style scoped>
.trip-day-card {
  border-top: 1px solid rgba(var(--v-border-color), 0.1);
  padding-top: 12px;
  margin-top: 12px;
}

.trip-day-card__recommended {
  display: flex;
  gap: 8px;
  overflow-x: auto;
  padding-bottom: 4px;
}

.trip-recommended-card {
  position: relative;
  flex: 0 0 96px;
  width: 96px;
}

.trip-recommended-card__title {
  cursor: pointer;
}

.trip-recommended-card__title:hover {
  text-decoration: underline;
}

/* `variant="elevated"` seul se fondait dans une photo claire (peu de contraste) — fond blanc
   translucide + ombre pour rester lisible quelle que soit la photo derrière. */
.trip-recommended-card__add {
  position: absolute;
  top: 2px;
  right: 2px;
  background: rgba(255, 255, 255, 0.85) !important;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.45);
}
</style>
