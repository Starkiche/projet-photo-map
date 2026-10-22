<template>
  <div class="trip-plan-detail-page pa-5">
    <div v-if="isLoading && !plan" class="d-flex justify-center py-12">
      <v-progress-circular indeterminate color="primary" />
    </div>

    <div v-else-if="!plan" class="text-center py-12">
      <BaseTypography text="Plan introuvable" :variant="ITypographyVariant.h3" class="text-medium-emphasis" />
    </div>

    <template v-else>
      <BaseBtnPrimary variant="text" :prepend-icon="mdiArrowLeft" text="Mes plans" class="mb-3" @click="router.push({ name: RouteName.TRIP_PLANS })" />

      <div class="trip-plan-header mb-4">
        <div class="trip-plan-header__title">
          <template v-if="!isEditingPlan">
            <div class="d-flex align-center ga-1">
              <BaseTypography :text="plan.title" :variant="ITypographyVariant.h2" class="font-weight-bold" />
              <!-- Indépendant du titre/dates du 1er bloc (demande explicite) : ne modifie que
                   `trip_plans`, jamais les blocs (cf. useTripPlanDetail.ts::updatePlan). -->
              <v-btn v-if="plan.canEdit" :icon="mdiPencil" size="x-small" variant="text" @click="onStartEditPlan()" />
            </div>
            <BaseTypography
              v-if="plan.startDate || plan.endDate"
              :text="`${plan.startDate ?? '?'} → ${plan.endDate ?? '?'}`"
              :variant="ITypographyVariant.body2"
              class="text-medium-emphasis"
            />
          </template>
          <template v-else>
            <BaseInputTextFields v-model="draftPlanTitle" density="compact" hide-details label="Nom du plan" class="trip-plan-header__title-input" />
            <BaseInputDate v-model:selected-dates="draftPlanDatesRange" :datepicker="{ multiple: 'range', max: maxPlanDate }" label="Dates" class="mt-2" />
            <div class="d-flex ga-2 mt-2">
              <BaseBtnPrimary text="Annuler" variant="outlined" size="small" @click="isEditingPlan = false" />
              <BaseBtnPrimary text="Valider" size="small" @click="onValidateEditPlan()" />
            </div>
          </template>
        </div>
        <div class="trip-plan-header__actions">
          <TripBudgetSummary :budget="plan.budget" />
          <v-btn
            v-if="plan.isOwner"
            data-tour="trip-plan-participants"
            variant="tonal"
            :prepend-icon="mdiAccountMultiplePlus"
            rounded="lg"
            @click="openParticipants()"
          >
            {{ plan.participants.length }}
          </v-btn>
          <v-btn v-if="plan.isOwner" :icon="mdiDelete" variant="text" color="error" @click="onDeletePlan()" />
        </div>
      </div>

      <div class="trip-plan-split">
        <div class="trip-plan-split__panel">
          <draggable
            v-if="plan.items.length"
            :model-value="plan.items"
            item-key="id"
            handle=".trip-item-drag-handle"
            class="d-flex flex-column ga-3 mb-4"
            :animation="200"
            :disabled="!plan.canEdit"
            @update:model-value="onReorderItems"
          >
            <template #item="{ element: item }">
              <TripBlockCard
                v-if="item.type === 'block'"
                :item="item"
                :plan-id="planId"
                :participants="plan.participants"
                :can-edit="plan.canEdit"
                @update-item="(data) => onUpdateItem(item.id, data)"
                @remove-item="onRemoveItem(item.id)"
                @add-place="(data) => onAddPlace(item.id, data)"
                @update-place="(placeId, data) => onUpdatePlace(placeId, data)"
                @remove-place="(placeId) => onRemovePlace(placeId)"
                @reorder-places="(orderedIds) => onReorderPlaces(item.id, orderedIds)"
                @focus-place="(lat, lng, dayDate) => onFocusPlace(lat, lng, dayDate)"
                @add-ticket="(dayDate) => onAddTicket(item.id, dayDate)"
                @update-ticket="(ticketId, data) => onUpdateTicket(ticketId, data)"
                @remove-ticket="(ticketId) => onRemoveTicket(ticketId)"
                @reorder-tickets="(orderedIds) => onReorderTickets(item.id, orderedIds)"
                @detail="(addressId) => openAddressDetail(addressId)"
              />
              <TripNoteCard
                v-else
                :item="item"
                :participants="plan.participants"
                :can-edit="plan.canEdit"
                @update-item="(data) => onUpdateItem(item.id, data)"
                @remove-item="onRemoveItem(item.id)"
              />
            </template>
          </draggable>

          <div v-if="plan.canEdit" class="d-flex ga-2 flex-wrap">
            <BaseBtnPrimary data-tour="trip-plan-add-block" :prepend-icon="mdiCityVariantOutline" text="Ajouter une ville / un lieu" @click="onAddBlock()" />
            <BaseBtnPrimary data-tour="trip-plan-add-note" variant="outlined" :prepend-icon="mdiNoteTextOutline" text="Ajouter une note" @click="onAddNote()" />
          </div>
        </div>
        <div class="trip-plan-split__map">
          <div class="trip-map-header">
            <BaseTypography
              v-if="mapMode === 'byDay' && mapDayLabel"
              :text="`Jour : ${mapDayLabel}`"
              :variant="ITypographyVariant.body1"
              class="font-weight-semiBold"
            />
            <v-spacer v-else />
            <v-btn-toggle v-model="mapMode" density="compact" mandatory color="primary" variant="outlined">
              <v-btn value="all" size="small">Tout</v-btn>
              <v-btn value="byDay" size="small">Jour par jour</v-btn>
            </v-btn-toggle>
          </div>
          <TripPlanMap
            ref="mapRef"
            :items="plan.items"
            :height="mapHeight"
            :day-filter="mapMode === 'byDay' ? mapDayDate : null"
            @marker-click="(addressId) => openAddressDetail(addressId)"
          />
        </div>
      </div>
    </template>

    <AdresseCardSidebar :adresse="selectedAdresse" :is-own-profile="isSelectedAdresseOwnProfile" @close="selectedAdresse = null" />

    <GuidedTour v-if="showTour" :steps="tourSteps" @done="onTourDone" />
  </div>
</template>

<script setup lang="ts">
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import BaseInputDate from '@/components/ui-kit/customs/base-input-date/BaseInputDate.vue'
import BaseInputTextFields from '@/components/ui-kit/form/BaseInputTextFields.vue'
import GuidedTour from '@/components/app/GuidedTour.vue'
import TripBlockCard from './components/TripBlockCard.vue'
import TripNoteCard from './components/TripNoteCard.vue'
import TripPlanMap from './components/TripPlanMap.vue'
import TripBudgetSummary from './components/TripBudgetSummary.vue'
import ModalManageParticipants from './components/ModalManageParticipants.vue'
import ModalDeleteTripPlan from './components/ModalDeleteTripPlan.vue'
import AdresseCardSidebar from '@/views/adressesPage/components/AdresseCardSidebar.vue'
import { getAddressById } from '@/services/adressesService'
import type { IAdresse } from '@/views/adressesPage/interfaces/IAdresse'
import { useAuthStore } from '@/stores/authStore'
import { useTripPlanDetail } from '@/composables/tripPlans/useTripPlanDetail'
import { dateFormat } from '@/helpers/Date.helper'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import router from '@/router'
import RouteName from '@/router/RouteName'
import useModalStore from '@/stores/modalStore'
import { parseDashDate } from '@/views/tripPlansPage/tripDays'
import type { ITripItem, ITripTransportType } from '@/views/tripPlansPage/interfaces/ITripPlan'
import {
  mdiAccountMultiplePlus,
  mdiArrowLeft,
  mdiCityVariantOutline,
  mdiDelete,
  mdiNoteTextOutline,
  mdiPencil
} from '@mdi/js'
import { format } from 'date-fns'
import { fr } from 'date-fns/locale'
import { useLoaderStore } from '@/stores/loaderStore'
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useDisplay } from 'vuetify'
import draggable from 'vuedraggable'

const props = defineProps<{ id: string }>()
const route = useRoute()
const { mobile } = useDisplay()
const { open } = useModalStore()
const authStore = useAuthStore()

const planId = computed(() => parseInt(props.id))
const {
  isLoading,
  plan,
  load,
  updatePlan,
  updateItem,
  addItem,
  removeItem,
  reorderItems,
  addPlace,
  updatePlace,
  removePlace,
  reorderPlaces,
  addTicket,
  updateTicket,
  removeTicket,
  reorderTickets,
  addParticipant,
  removeParticipant,
  linkParticipant
} = useTripPlanDetail()

const mapHeight = computed(() => (mobile.value ? 320 : 640))
const mapRef = ref<InstanceType<typeof TripPlanMap> | null>(null)

// ─── Affichage de la carte : "Tout" (par défaut, comportement historique) ou "Jour par jour"
// (demande explicite) — dans ce 2e mode, cliquer sur une adresse d'un jour filtre la carte aux
// adresses de CE jour et affiche son libellé au-dessus. ─────
const mapMode = ref<'all' | 'byDay'>('all')
const mapDayDate = ref<string | null>(null)
const mapDayLabel = computed(() => {
  if (!mapDayDate.value) return ''
  const date = parseDashDate(mapDayDate.value.split('-').reverse().join('/'))
  if (!date) return mapDayDate.value
  const label = format(date, 'EEEE dd MMMM yyyy', { locale: fr })
  return label.charAt(0).toUpperCase() + label.slice(1)
})

// Tous les jours disponibles (toutes adresses de tous les blocs), triés — sert à préremplir un jour
// dès le passage en mode "Jour par jour", pour ne pas laisser la carte vide avant le premier clic.
const allPlaceDays = computed(() => {
  const days = new Set<string>()
  for (const item of plan.value?.items ?? []) {
    for (const place of item.places) {
      if (place.dayDate) days.add(place.dayDate)
    }
  }
  return [...days].sort()
})

watch(mapMode, (mode) => {
  if (mode === 'byDay' && !mapDayDate.value) {
    mapDayDate.value = allPlaceDays.value[0] ?? null
  }
})

const onFocusPlace = (lat: number, lng: number, dayDate?: string) => {
  mapRef.value?.focusOn(lat, lng)
  if (mapMode.value === 'byDay' && dayDate) mapDayDate.value = dayDate
}

// ─── Titre/dates du plan (indépendants des blocs, demande explicite) ─────
const isEditingPlan = ref(false)
const draftPlanTitle = ref('')
const draftPlanDatesRange = ref<Date[]>([])
const maxPlanDate = new Date(new Date().setFullYear(new Date().getFullYear() + 3))

const onStartEditPlan = () => {
  if (!plan.value) return
  draftPlanTitle.value = plan.value.title
  const dates = [parseDashDate(plan.value.startDate), parseDashDate(plan.value.endDate)].filter((d): d is Date => d instanceof Date)
  draftPlanDatesRange.value = dates.length === 2 ? dates : []
  isEditingPlan.value = true
}

const onValidateEditPlan = () => {
  const [start, end] = draftPlanDatesRange.value
  updatePlan(planId.value, {
    title: draftPlanTitle.value.trim() || undefined,
    startDate: start ? dateFormat(start) : null,
    endDate: end ? dateFormat(end) : null
  })
  isEditingPlan.value = false
}

// ─── Fiche détail d'une adresse (panneau AdresseCardSidebar.vue, patron AdressesPage.vue) —
// ouverte depuis "Lieux recommandés", le "?" d'un lieu déjà ajouté, ou un marqueur de la carte.
// Une adresse consultée ici peut appartenir à n'importe qui (recommandations "toutes les
// adresses"), d'où `ownerUsername` (getAddressById) pour dériver isOwnProfile plutôt que supposer
// que c'est toujours la sienne. ─────
const selectedAdresse = ref<IAdresse | null>(null)
const isSelectedAdresseOwnProfile = computed(() => selectedAdresse.value?.ownerUsername === authStore.currentUsername)
const openAddressDetail = async (addressId: number) => {
  try {
    selectedAdresse.value = await getAddressById(addressId)
  } catch {
    selectedAdresse.value = null
  }
}

const onReorderItems = (newOrder: ITripItem[]) => {
  reorderItems(
    planId.value,
    newOrder.map((it) => it.id)
  )
}

const onUpdateItem = (itemId: number, data: Record<string, unknown>) => updateItem(planId.value, itemId, data)
const onRemoveItem = (itemId: number) => removeItem(planId.value, itemId)

const onAddBlock = () => addItem(planId.value, { type: 'block', title: 'Nouveau lieu' })
const onAddNote = () => addItem(planId.value, { type: 'note', noteText: '' })

const onAddPlace = (
  itemId: number,
  data: {
    addressId?: number
    title: string
    latitude: number
    longitude: number
    photoUrl?: string
    typeOfAdress?: string[]
    dayDate?: string
    timeOfDay?: ITripItem['places'][number]['timeOfDay']
  }
) => addPlace(planId.value, itemId, data)
const onUpdatePlace = (
  placeId: number,
  data: { noteText?: string; amount?: number | null; currency?: string; payerParticipantIds?: number[]; timeOfDay?: ITripItem['places'][number]['timeOfDay'] }
) => updatePlace(planId.value, placeId, data)
const onRemovePlace = (placeId: number) => removePlace(planId.value, placeId)
const onReorderPlaces = (itemId: number, orderedIds: number[]) => reorderPlaces(planId.value, itemId, orderedIds)

const onAddTicket = (itemId: number, dayDate: string) => addTicket(planId.value, itemId, { dayDate, transportType: 'train' })
const onUpdateTicket = (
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
) => updateTicket(planId.value, ticketId, data)
const onRemoveTicket = (ticketId: number) => removeTicket(planId.value, ticketId)
const onReorderTickets = (itemId: number, orderedIds: number[]) => reorderTickets(planId.value, itemId, orderedIds)

const openParticipants = () => {
  if (!plan.value) return
  open({
    component: ModalManageParticipants,
    componentProps: {
      participants: plan.value.participants,
      onAdd: async (data: { displayName?: string; username?: string }) => addParticipant(planId.value, data),
      onRemoveParticipant: async (participantId: number) => removeParticipant(planId.value, participantId),
      onLink: async (participantId: number, username: string) => linkParticipant(planId.value, participantId, username)
    }
  })
}

const onDeletePlan = () => {
  if (!plan.value) return
  open({
    component: ModalDeleteTripPlan,
    componentProps: {
      planId: planId.value,
      planTitle: plan.value.title,
      onDeleted: () => router.push({ name: RouteName.TRIP_PLANS })
    }
  })
}

// ─── Tuto live à la création d'un plan (?tour=1, posé par ModalCreateTripPlan.vue) ─────
const showTour = ref(route.query.tour === '1')
const tourSteps = [
  {
    selector: '[data-tour="trip-plan-search"]',
    title: 'Ajoute tes premières adresses',
    text: 'Recherche un restaurant, un musée, un hôtel... il s\'ajoute directement sur la carte à droite, dans ce bloc.'
  },
  {
    selector: '[data-tour="trip-plan-add-block"]',
    title: 'Ajoute une étape',
    text: 'Un nouveau bloc pour une autre ville ou un lieu hors de ce bloc. Glisse-le où tu veux pour changer l\'ordre du voyage.'
  },
  {
    selector: '[data-tour="trip-plan-add-note"]',
    title: 'Ajoute une note libre',
    text: 'Pour un rappel entre deux étapes, comme réserver un train — avec son propre coût si besoin.'
  },
  {
    selector: '[data-tour="trip-plan-participants"]',
    title: 'Invite des participants',
    text: 'Ajoute des collaborateurs avec un compte (ils peuvent modifier le plan), ou juste des personnes pour répartir le budget.'
  },
  {
    selector: '[data-tour="trip-plan-budget"]',
    title: 'Suis ton budget',
    text: 'Ajoute un montant sur chaque adresse, vol ou train, et choisis qui paie : le total et la part de chacun se calculent automatiquement.'
  }
]
const onTourDone = () => {
  showTour.value = false
  router.replace({ query: {} })
}

// Écran de chargement (affiché par le routeur) masqué une fois le plan chargé.
onMounted(async () => {
  try {
    await load(planId.value)
  } finally {
    useLoaderStore().hide()
  }
})
</script>

<style scoped>
.trip-plan-detail-page {
  max-width: 1400px;
  margin: 0 auto;
}

.trip-plan-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
}

.trip-plan-header__title-input {
  max-width: 320px;
}

.trip-plan-header__actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.trip-plan-split {
  display: flex;
  align-items: flex-start;
  gap: 32px;
}

.trip-plan-split__panel {
  flex: 0 1 45%;
  min-width: 320px;
  max-height: 80vh;
  overflow-y: auto;
}

.trip-plan-split__map {
  flex: 1 1 55%;
  min-width: 0;
  position: sticky;
  top: 24px;
}

.trip-map-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 8px;
  min-height: 32px;
}

@media (max-width: 900px) {
  .trip-plan-split {
    flex-direction: column;
  }

  .trip-plan-split__panel {
    max-height: none;
    width: 100%;
  }

  .trip-plan-split__map {
    position: static;
    width: 100%;
  }
}
</style>
