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
          <BaseTypography :text="plan.title" :variant="ITypographyVariant.h2" class="font-weight-bold" />
          <BaseTypography
            v-if="plan.startDate || plan.endDate"
            :text="`${plan.startDate ?? '?'} → ${plan.endDate ?? '?'}`"
            :variant="ITypographyVariant.body2"
            class="text-medium-emphasis"
          />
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
                @focus-place="(lat, lng) => mapRef?.focusOn(lat, lng)"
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
          <TripPlanMap ref="mapRef" :items="plan.items" :height="mapHeight" />
        </div>
      </div>
    </template>

    <GuidedTour v-if="showTour" :steps="tourSteps" @done="onTourDone" />
  </div>
</template>

<script setup lang="ts">
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import GuidedTour from '@/components/app/GuidedTour.vue'
import TripBlockCard from './components/TripBlockCard.vue'
import TripNoteCard from './components/TripNoteCard.vue'
import TripPlanMap from './components/TripPlanMap.vue'
import TripBudgetSummary from './components/TripBudgetSummary.vue'
import ModalManageParticipants from './components/ModalManageParticipants.vue'
import ModalDeleteTripPlan from './components/ModalDeleteTripPlan.vue'
import { useTripPlanDetail } from '@/composables/tripPlans/useTripPlanDetail'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import router from '@/router'
import RouteName from '@/router/RouteName'
import useModalStore from '@/stores/modalStore'
import type { ITripItem } from '@/views/tripPlansPage/interfaces/ITripPlan'
import {
  mdiAccountMultiplePlus,
  mdiArrowLeft,
  mdiCityVariantOutline,
  mdiDelete,
  mdiNoteTextOutline
} from '@mdi/js'
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { useDisplay } from 'vuetify'
import draggable from 'vuedraggable'

const props = defineProps<{ id: string }>()
const route = useRoute()
const { mobile } = useDisplay()
const { open } = useModalStore()

const planId = computed(() => parseInt(props.id))
const {
  isLoading,
  plan,
  load,
  updateItem,
  addItem,
  removeItem,
  reorderItems,
  addPlace,
  updatePlace,
  removePlace,
  reorderPlaces,
  addParticipant,
  removeParticipant,
  linkParticipant
} = useTripPlanDetail()

const mapHeight = computed(() => (mobile.value ? 320 : 640))
const mapRef = ref<InstanceType<typeof TripPlanMap> | null>(null)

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
  data: { addressId?: number; title: string; latitude: number; longitude: number; photoUrl?: string; typeOfAdress?: string[] }
) => addPlace(planId.value, itemId, data)
const onUpdatePlace = (placeId: number, data: { noteText?: string; amount?: number | null; currency?: string; payerParticipantIds?: number[] }) =>
  updatePlace(planId.value, placeId, data)
const onRemovePlace = (placeId: number) => removePlace(planId.value, placeId)
const onReorderPlaces = (itemId: number, orderedIds: number[]) => reorderPlaces(planId.value, itemId, orderedIds)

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

onMounted(() => load(planId.value))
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
