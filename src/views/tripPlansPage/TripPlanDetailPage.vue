<template>
  <div class="trip-plan-detail-page px-5 pb-6">
    <!-- Chargement : barre et itinéraire squelettes. -->
    <div v-if="isLoading && !plan" class="pt-4 d-flex flex-column ga-4">
      <SkeletonBlock height="68px" radius="20px" />
      <div class="trip-plan-split">
        <div class="trip-plan-split__panel d-flex flex-column ga-3">
          <SkeletonBlock v-for="n in 3" :key="n" height="120px" radius="18px" />
        </div>
        <div class="trip-plan-split__side">
          <SkeletonBlock :height="`${mapHeight}px`" radius="20px" />
        </div>
      </div>
    </div>

    <div v-else-if="!plan" class="text-center py-12">
      <BaseTypography text="Plan introuvable" :variant="ITypographyVariant.h3" class="text-medium-emphasis" />
    </div>

    <template v-else>
      <TripPlanActionBar
        :plan="plan"
        @back="router.push({ name: RouteName.TRIP_PLANS })"
        @edit="openEditPlan()"
        @share="sharePlan()"
        @participants="openParticipants()"
        @delete="onDeletePlan()"
        v-model:view="view"
        @preview="router.push({ name: RouteName.TRIP_PLAN_PREVIEW, params: { id: plan.slug ?? planId } })"
      />

      <TripInviteBanner v-if="plan.myInvitePending" :participants="plan.participants" :on-respond="respondInvitation" />

      <!-- Archivé par soi : rappel, et retour dans les voyages actifs. -->
      <div v-if="plan.archived" class="trip-archived">
        <v-icon :icon="mdiArchiveOutline" size="18" />
        <span>Voyage archivé : il est rangé dans l'onglet « Archivés » de votre liste.</span>
        <BaseBtnPrimary text="Désarchiver" size="small" variant="outlined" @click="unarchive" />
      </div>

      <TripPlanOverviewMap
        v-if="view === 'map'"
        :items="plan.items"
        :recommended-by-item="recommendedByItem"
        @place-click="openPlaceInfo"
        @recommendation-click="openRecommendationInfo"
      />

      <TripPlanCalendar
        v-else-if="view === 'calendar'"
        :plan="plan"
        fill-height
        :can-edit="plan.canEdit"
        class="mt-2"
        @place-click="openPlaceInfo"
        @update-place="(placeId, data) => onUpdatePlace(placeId, data)"
        @remove-place="(placeId) => onRemovePlace(placeId)"
        @update-ticket="(ticketId, data) => onUpdateTicket(ticketId, data)"
        @remove-ticket="(ticketId) => onRemoveTicket(ticketId)"
        @remove-item="(itemId) => onRemoveItem(itemId)"
      />

      <div v-else class="trip-plan-split">
        <div class="trip-plan-split__panel">
          <div class="trip-itinerary-head">
            <span class="trip-itinerary-head__label">Itinéraire</span>
            <span v-if="stopCount" class="trip-itinerary-head__count">
              {{ stopCount }} étape{{ stopCount > 1 ? 's' : '' }} · {{ placeCount }} adresse{{ placeCount > 1 ? 's' : '' }}
            </span>
          </div>

          <!-- Aucune étape (voyage tout juste créé) : invitation à ajouter la première. -->
          <div v-if="!plan.items.length" class="trip-empty">
            <span class="trip-empty__icon"><v-icon :icon="mdiMapMarkerPath" size="28" /></span>
            <span class="trip-empty__title">Votre itinéraire est vide</span>
            <span class="trip-empty__text">Ajoutez une première étape : une ville ou un lieu, avec ses adresses et ses dates.</span>
          </div>

          <!-- Trajet pour rejoindre la 1re étape (avion, train… depuis chez soi). -->
          <button v-if="plan.canEdit && plan.items[0]?.type === 'block'" type="button" class="trip-transfer-first" @click="onAddTransferBeforeFirst()">
            <v-icon :icon="mdiTransitConnectionVariant" size="17" />
            Ajouter un trajet avant {{ plan.items[0].title || 'la 1re étape' }}
          </button>

          <!-- Étapes reliées par un fil (frise du voyage), réordonnables par glisser-déposer. -->
          <draggable
            v-if="plan.items.length"
            :model-value="plan.items"
            item-key="id"
            handle=".trip-item-drag-handle"
            class="trip-itinerary d-flex flex-column ga-3 mb-4"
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
                :plan-start-date="plan.startDate"
                :plan-end-date="plan.endDate"
                :recommended-places="recommendedByItem[item.id] ?? []"
                :show-pool="mobile"
                :active="!mobile && activeItem?.id === item.id"
                @activate="activeItemId = item.id"
                @update-item="(data) => onUpdateItem(item.id, data)"
                @remove-item="onRemoveItem(item.id)"
                @add-place="(data) => onAddPlace(item.id, data)"
                @update-place="(placeId, data) => onUpdatePlace(placeId, data)"
                @remove-place="(placeId) => onRemovePlace(placeId)"
                @place-info="openPlaceInfo"
                @recommendation-info="(rec) => openRecommendationInfo(rec, item.id)"
                @add-ticket="onAddTicket(item.id)"
                @update-ticket="(ticketId, data) => onUpdateTicket(ticketId, data)"
                @remove-ticket="(ticketId) => onRemoveTicket(ticketId)"
                @add-transfer="onAddTransfer(item)"
              />
              <TripTransferCard
                v-else-if="item.type === 'transfer'"
                :item="item"
                :participants="plan.participants"
                :can-edit="plan.canEdit"
                :plan-start-date="plan.startDate"
                :plan-end-date="plan.endDate"
                @update-ticket="(ticketId, data) => onUpdateTicket(ticketId, data)"
                @remove-item="onRemoveItem(item.id)"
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

          <div v-if="plan.canEdit" class="trip-add-actions">
            <BaseBtnPrimary data-tour="trip-plan-add-block" :prepend-icon="mdiCityVariantOutline" text="Ajouter une ville / un lieu" @click="onAddBlock()" />
            <BaseBtnPrimary data-tour="trip-plan-add-transfer" variant="outlined" :prepend-icon="mdiTransitConnectionVariant" text="Ajouter un trajet" @click="onAddTransfer()" />
            <BaseBtnPrimary data-tour="trip-plan-add-note" variant="outlined" :prepend-icon="mdiNoteTextOutline" text="Ajouter une note" @click="onAddNote()" />
          </div>
        </div>

        <!-- PC : « Ajouter des adresses » de l'étape choisie (à visiter + conseillées par catégorie),
             à glisser dans les jours de gauche. Mobile : dans chaque étape (TripBlockCard.vue). -->
        <aside v-if="!mobile" class="trip-plan-split__side">
          <div class="trip-side">
            <header class="trip-side__head">
              <span class="trip-side__title">
                <v-icon :icon="mdiMapMarkerPlusOutline" size="20" />
                Ajouter des adresses
              </span>
              <div v-if="blocks.length > 1" class="trip-side__stages">
                <button
                  v-for="block in blocks"
                  :key="block.id"
                  type="button"
                  class="trip-side__stage"
                  :class="{ 'trip-side__stage--active': activeItem?.id === block.id }"
                  @click="activeItemId = block.id"
                >
                  {{ block.title || 'Sans titre' }}
                </button>
              </div>
            </header>
            <p v-if="!activeItem" class="trip-side__empty">Ajoutez une étape à votre voyage pour y ajouter des adresses.</p>
            <TripPlacePool
              v-else
              :key="activeItem.id"
              :item-id="activeItem.id"
              :stage-title="activeItem.title || 'cette étape'"
              :places="activePoolPlaces"
              :tickets="activePoolTickets"
              :all-places="activeItem.places"
              :participants="plan.participants"
              :can-edit="plan.canEdit"
              :has-days="activeDays.length > 0"
              :recommended-places="recommendedByItem[activeItem.id] ?? []"
              @add-place="(data) => onAddPlace(activeItem!.id, data)"
              @update-place="(placeId, data) => onUpdatePlace(placeId, data)"
              @remove-place="(placeId) => onRemovePlace(placeId)"
              @place-info="openPlaceInfo"
              @recommendation-info="(rec) => openRecommendationInfo(rec, activeItem!.id)"
              @add-ticket="onAddTicket(activeItem.id)"
              @update-ticket="(ticketId, data) => onUpdateTicket(ticketId, data)"
              @remove-ticket="(ticketId) => onRemoveTicket(ticketId)"
            />
          </div>
        </aside>
      </div>
    </template>

    <AdresseCardSidebar :adresse="selectedAdresse" :is-own-profile="isSelectedAdresseOwnProfile" @close="closeAddressDetail">
      <!-- Adresse conseillée (carte, lignes par catégorie) : ajout dans « À visiter » de son étape. -->
      <template v-if="pendingRecommendation && plan?.canEdit" #actions>
        <BaseBtnPrimary
          :text="`Ajouter à mon voyage (${pendingRecommendation.stageTitle})`"
          :prepend-icon="mdiPlus"
          block
          size="small"
          :loading="isAddingRecommendation"
          @click="addPendingRecommendation"
        />
      </template>
    </AdresseCardSidebar>

    <!-- Conseils (bouton « ? ») et retour en haut. -->
    <template v-if="plan">
      <HelpTipsFab @click="openTips" />
      <ScrollToTopButton />
    </template>
    <GuidedTour v-if="showTour" :steps="activeTourSteps" @done="onTourDone" />
  </div>
</template>

<script setup lang="ts">
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import SkeletonBlock from '@/components/app/SkeletonBlock.vue'
import useToast from '@/composables/utils/useToast'
import GuidedTour from '@/components/app/GuidedTour.vue'
import type { GuidedTourStep } from '@/components/app/GuidedTour.vue'
import TripBlockCard from './components/TripBlockCard.vue'
import TripNoteCard from './components/TripNoteCard.vue'
import TripTransferCard from './components/TripTransferCard.vue'
import TripPlanOverviewMap from './components/TripPlanOverviewMap.vue'
import TripPlanCalendar from './components/TripPlanCalendar.vue'
import { usePageFullHeight } from '@/composables/utils/usePageFullHeight'
import TripPlacePool from './components/TripPlacePool.vue'
import TripPlanActionBar from './components/TripPlanActionBar.vue'
import HelpTipsFab from '@/components/app/HelpTipsFab.vue'
import ScrollToTopButton from '@/components/app/ScrollToTopButton.vue'
import TripInviteBanner from './components/TripInviteBanner.vue'
import ModalCreateTripPlan from './components/ModalCreateTripPlan.vue'
import ModalAddTripBlock from './components/ModalAddTripBlock.vue'
import ModalTripStay from './components/ModalTripStay.vue'
import ModalManageParticipants from './components/ModalManageParticipants.vue'
import ModalDeleteTripPlan from './components/ModalDeleteTripPlan.vue'
import AdresseCardSidebar from '@/views/adressesPage/components/AdresseCardSidebar.vue'
import { getAddressById } from '@/services/adressesService'
import type { IAdresse } from '@/views/adressesPage/interfaces/IAdresse'
import { useAuthStore } from '@/stores/authStore'
import { useTripPlanDetail } from '@/composables/tripPlans/useTripPlanDetail'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import router from '@/router'
import RouteName from '@/router/RouteName'
import useModalStore from '@/stores/modalStore'
import { tripPlansService } from '@/services/tripPlansService'
import { getDaysBetween } from '@/views/tripPlansPage/tripDays'
import { TRIP_AGENDA_KEY } from '@/views/tripPlansPage/tripAgenda'
import { TRIP_DAY_NOTES_KEY, TRIP_STAYS_KEY, TRIP_DRAGGING_KIND_KEY, TRIP_JOIN_EVERYONE_KEY, TRIP_JOIN_KEY, TRIP_FILES_KEY, TRIP_ME_PARTICIPANT_KEY, TRIP_PLAN_ID_KEY } from '@/views/tripPlansPage/tripPlaceDrag'
import type { ITripItem, ITripPlace, ITripPlanView, ITripRecommendedPlace, ITripStayInput, ITripTransportType } from '@/views/tripPlansPage/interfaces/ITripPlan'
import {
  mdiArchiveOutline,
  mdiCityVariantOutline,
  mdiMapMarkerPath,
  mdiMapMarkerPlusOutline,
  mdiNoteTextOutline,
  mdiPlus,
  mdiTransitConnectionVariant
} from '@mdi/js'
import { useLoaderStore } from '@/stores/loaderStore'
import { computed, onMounted, provide, ref, watch, nextTick } from 'vue'
import { useDisplay } from 'vuetify'
import draggable from 'vuedraggable'

const props = defineProps<{ id: string }>()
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
  moveAgendaEntry,
  reorderAgenda,
  addTicket,
  updateTicket,
  removeTicket,
  joinItem,
  joinEveryone,
  uploadFile,
  updateFile,
  removeFile,
  addDayNote,
  addStay,
  updateStay,
  removeStay,
  updateDayNote,
  removeDayNote,
  addParticipant,
  removeParticipant,
  renameParticipant,
  linkParticipant
} = useTripPlanDetail()

const mapHeight = computed(() => (mobile.value ? 320 : 640))

// ─── Itinéraire ou carte du voyage ─────
const view = ref<ITripPlanView>('itinerary')
// Calendrier sur PC : seul le calendrier défile (pas la page, pas de pied de page).
usePageFullHeight(computed(() => view.value === 'calendar' && !mobile.value))

// Pour les listes d'adresses et de billets (étapes et panneau de droite) : voyage et type d'élément
// en cours de glisser-déposer (cf. tripPlaceDrag.ts).
provide(TRIP_PLAN_ID_KEY, planId.value)
provide(
  TRIP_ME_PARTICIPANT_KEY,
  computed(() => plan.value?.meParticipantId ?? null)
)
provide(TRIP_JOIN_KEY, (kind, id, join, participantId) => void joinItem(planId.value, kind, id, join, participantId))
provide(TRIP_JOIN_EVERYONE_KEY, (kind, id, everyone) => void joinEveryone(planId.value, kind, id, everyone))
provide(TRIP_FILES_KEY, {
  upload: (kind, ownerId, file, participantId) => uploadFile(planId.value, kind, ownerId, file, participantId),
  assign: (kind, ownerId, fileId, participantId) => updateFile(planId.value, kind, ownerId, fileId, participantId),
  remove: (kind, ownerId, fileId) => removeFile(planId.value, kind, ownerId, fileId)
})
provide(TRIP_AGENDA_KEY, {
  move: (itemId, entry, target, ordered) => void moveAgendaEntry(planId.value, itemId, entry, target, ordered),
  reorder: (itemId, ordered) => void reorderAgenda(planId.value, itemId, ordered)
})
provide(TRIP_STAYS_KEY, {
  edit: (itemId, nightDate, stay) =>
    open({
      component: ModalTripStay,
      componentProps: {
        stay,
        nightDate,
        planStartDate: plan.value?.startDate,
        planEndDate: plan.value?.endDate,
        onSave: (data: ITripStayInput) => (stay ? updateStay(planId.value, stay.id, data) : addStay(planId.value, itemId, data))
      }
    }),
  remove: (stayId) => removeStay(planId.value, stayId)
})
provide(TRIP_DAY_NOTES_KEY, {
  add: (itemId, dayDate, timeOfDay, data) => addDayNote(planId.value, itemId, { ...data, dayDate, timeOfDay }),
  update: (noteId, data) => updateDayNote(planId.value, noteId, data),
  remove: (noteId) => removeDayNote(planId.value, noteId)
})
provide(TRIP_DRAGGING_KIND_KEY, ref<'place' | 'ticket' | null>(null))

// ─── Adresses conseillées de chaque étape (rechargées si l'étape change de nom) ─────
const blocks = computed(() => plan.value?.items.filter((i) => i.type === 'block') ?? [])
const recommendedByItem = ref<Record<number, ITripRecommendedPlace[]>>({})
const loadedRecommendations = new Map<number, string>()
watch(
  () => blocks.value.map((b) => `${b.id}:${b.title ?? ''}`).join('|'),
  () => {
    for (const block of blocks.value) {
      const key = block.title ?? ''
      if (loadedRecommendations.get(block.id) === key) continue
      loadedRecommendations.set(block.id, key)
      tripPlansService
        .recommendedPlaces(planId.value, block.id)
        .then((recs) => (recommendedByItem.value = { ...recommendedByItem.value, [block.id]: recs }))
        .catch(() => undefined)
    }
  },
  { immediate: true }
)

// ─── Étape affichée dans le panneau de droite (PC) : la 1re par défaut, ou celle cliquée ─────
const activeItemId = ref<number | null>(null)
const activeItem = computed(() => blocks.value.find((b) => b.id === activeItemId.value) ?? blocks.value[0] ?? null)
const activeDays = computed(() => (activeItem.value ? getDaysBetween(activeItem.value.startDate, activeItem.value.endDate) : []))
// Sans jour, ou d'un jour hors des dates de l'étape : « À visiter » (même règle que TripBlockCard.vue).
const activePoolPlaces = computed(() => activeItem.value?.places.filter((p) => !p.dayDate || !activeDays.value.includes(p.dayDate)) ?? [])
const activePoolTickets = computed(() => activeItem.value?.tickets.filter((t) => !t.dayDate || !activeDays.value.includes(t.dayDate)) ?? [])

// Itinéraire : nombre d'étapes (blocs) et d'adresses.
const stopCount = computed(() => plan.value?.items.filter((i) => i.type === 'block').length ?? 0)
const placeCount = computed(() => plan.value?.items.reduce((sum, i) => sum + i.places.length, 0) ?? 0)

// ─── Nom et dates du voyage (indépendants des blocs, demande explicite) : même fenêtre qu'à la
// création (ModalCreateTripPlan.vue), en mode modification. ─────
const openEditPlan = () => {
  if (!plan.value) return
  open({
    component: ModalCreateTripPlan,
    componentProps: {
      plan: { title: plan.value.title, startDate: plan.value.startDate, endDate: plan.value.endDate },
      onSave: (data: { title: string; startDate: string | null; endDate: string | null }) => updatePlan(planId.value, data)
    }
  })
}

// ─── Envoyer : partage natif (téléphone) ou lien copié. Seuls les participants avec un compte
// peuvent ouvrir le voyage. ─────
const toast = useToast()
const sharePlan = async () => {
  if (!plan.value) return
  const url = window.location.origin + router.resolve({ name: RouteName.TRIP_PLAN_DETAIL, params: { id: plan.value.slug ?? planId.value } }).href
  const title = plan.value.title
  if (navigator.share) {
    try {
      await navigator.share({ title, text: `Notre voyage « ${title} » sur Photo Map`, url })
      return
    } catch (err) {
      if ((err as DOMException)?.name === 'AbortError') return
    }
  }
  try {
    await navigator.clipboard.writeText(url)
    toast.displaySuccess({
      message: 'Lien du voyage copié. Seuls les participants invités avec leur compte peuvent l’ouvrir.',
      hideCloseButton: true
    })
  } catch {
    toast.displayError({ message: `Impossible de copier le lien : ${url}` })
  }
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

// Adresse du voyage : sa fiche si elle vient d'une adresse enregistrée, sinon une fiche simple
// (nom, type, photo, lien Google Maps) pour un lieu ajouté par la recherche.
const openPlaceInfo = (place: ITripPlace) => {
  pendingRecommendation.value = null
  if (place.addressId) {
    void openAddressDetail(place.addressId)
    return
  }
  selectedAdresse.value = {
    id: -place.id,
    typeOfAdress: place.typeOfAdress as IAdresse['typeOfAdress'],
    title: place.title,
    pointsForts: [],
    locationName: place.addressText ?? '',
    country: '',
    latitude: place.latitude ?? 0,
    longitude: place.longitude ?? 0,
    mainPicSrc: place.photoUrl ?? '',
    additionalPicsSrc: [],
    description: place.noteText ?? '',
    googleMapsLink: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place.latitude != null ? `${place.title} ${place.latitude},${place.longitude}` : `${place.title} ${place.addressText ?? ''}`.trim())}`
  }
}

// Adresse conseillée : sa fiche, avec « Ajouter à mon voyage » (dans « À visiter » de son étape).
const pendingRecommendation = ref<{ rec: ITripRecommendedPlace; itemId: number; stageTitle: string } | null>(null)
const isAddingRecommendation = ref(false)
const openRecommendationInfo = (rec: ITripRecommendedPlace, itemId: number) => {
  const stage = blocks.value.find((b) => b.id === itemId)
  pendingRecommendation.value = { rec, itemId, stageTitle: stage?.title || 'étape' }
  void openAddressDetail(rec.addressId)
}
const addPendingRecommendation = async () => {
  const pending = pendingRecommendation.value
  if (!pending) return
  isAddingRecommendation.value = true
  try {
    const ok = await addPlace(planId.value, pending.itemId, {
      addressId: pending.rec.addressId,
      title: pending.rec.title,
      latitude: pending.rec.latitude,
      longitude: pending.rec.longitude,
      photoUrl: pending.rec.photoUrl,
      typeOfAdress: pending.rec.typeOfAdress
    })
    if (ok) {
      toast.displaySuccess({ message: `« ${pending.rec.title} » ajoutée à « ${pending.stageTitle} » (À visiter).`, hideCloseButton: true })
      closeAddressDetail()
    }
  } finally {
    isAddingRecommendation.value = false
  }
}
const closeAddressDetail = () => {
  selectedAdresse.value = null
  pendingRecommendation.value = null
}

const onReorderItems = (newOrder: ITripItem[]) => {
  reorderItems(
    planId.value,
    newOrder.map((it) => it.id)
  )
}

const onUpdateItem = (itemId: number, data: Record<string, unknown>) => updateItem(planId.value, itemId, data)
const onRemoveItem = (itemId: number) => removeItem(planId.value, itemId)

// Nouvelle étape : nom et dates demandés dans une fenêtre (dates comprises dans celles du voyage).
const onAddBlock = () => {
  if (!plan.value) return
  open({
    component: ModalAddTripBlock,
    componentProps: {
      planStartDate: plan.value.startDate,
      planEndDate: plan.value.endDate,
      onAdd: (data: { title: string; startDate?: string; endDate?: string; latitude?: number; longitude?: number }) =>
        addItem(planId.value, { type: 'block', ...data })
    }
  })
}
const onAddNote = () => addItem(planId.value, { type: 'note', noteText: '' })

// Trajet pour rejoindre la 1re étape : en tête de l'itinéraire, arrivée = la 1re étape, date = son
// premier jour.
const onAddTransferBeforeFirst = () => {
  const first = plan.value?.items[0]
  if (!first) return
  addItem(planId.value, {
    type: 'transfer',
    atStart: true,
    transportType: 'train',
    arrivalPlace: first.title ?? undefined,
    dayDate: getDaysBetween(first.startDate, first.endDate)[0]
  })
}

// Trajet entre deux étapes : juste après `after` (sinon à la fin), départ = cette étape, arrivée =
// l'étape suivante, date = dernier jour de l'étape.
const onAddTransfer = (after?: ITripItem) => {
  const items = plan.value?.items ?? []
  const from = after ?? [...items].reverse().find((i) => i.type === 'block')
  const fromIndex = from ? items.indexOf(from) : -1
  const next = fromIndex >= 0 ? items.slice(fromIndex + 1).find((i) => i.type === 'block') : undefined
  const fromDays = from ? getDaysBetween(from.startDate, from.endDate) : []
  const lastDay = fromDays[fromDays.length - 1]
  addItem(planId.value, {
    type: 'transfer',
    afterItemId: after?.id,
    transportType: 'train',
    departurePlace: from?.title ?? undefined,
    arrivalPlace: next?.title ?? undefined,
    dayDate: lastDay
  })
}

const onAddPlace = (
  itemId: number,
  data: {
    addressId?: number
    title: string
    latitude?: number
    longitude?: number
    addressText?: string
    photoUrl?: string
    typeOfAdress?: string[]
    dayDate?: string
    timeOfDay?: ITripItem['places'][number]['timeOfDay']
  }
) => addPlace(planId.value, itemId, data)
const onUpdatePlace = (
  placeId: number,
  data: { noteText?: string; amount?: number | null; currency?: string; payerParticipantIds?: number[]; priceMode?: 'per_person' | 'total'; timeOfDay?: ITripItem['places'][number]['timeOfDay']; typeOfAdress?: string[]; startTime?: string | null; endTime?: string | null }
) => updatePlace(planId.value, placeId, data)
const onRemovePlace = (placeId: number) => removePlace(planId.value, placeId)

// Nouveau billet : dans « À visiter » de l'étape, à placer ensuite dans un jour.
const onAddTicket = (itemId: number) => addTicket(planId.value, itemId, { transportType: 'train' })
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
    priceMode?: 'per_person' | 'total'
  }
) => updateTicket(planId.value, ticketId, data)
const onRemoveTicket = (ticketId: number) => removeTicket(planId.value, ticketId)

// Invitation : accepter → voyage modifiable ; refuser → retour à la liste.
const respondInvitation = async (accept: boolean) => {
  try {
    await tripPlansService.respondInvitation(planId.value, accept)
  } catch {
    toast.displayError({ message: "Impossible de répondre à l'invitation." })
    return
  }
  if (accept) {
    toast.displaySuccess({ message: 'Bienvenue dans le voyage ! Tu peux maintenant le modifier.', hideCloseButton: true })
    await load(planId.value)
  } else {
    toast.displaySuccess({ message: 'Invitation refusée.', hideCloseButton: true })
    router.push({ name: RouteName.TRIP_PLANS })
  }
}

const unarchive = async () => {
  try {
    await tripPlansService.archive(planId.value, false)
    if (plan.value) plan.value.archived = undefined
    toast.displaySuccess({ message: 'Voyage remis dans les voyages actifs.', hideCloseButton: true })
  } catch {
    toast.displayError({ message: 'Impossible de désarchiver ce voyage.' })
  }
}

// Quitter le voyage (fenêtre des participants) : retour à la liste.
const leavePlan = async () => {
  try {
    await tripPlansService.leave(planId.value)
  } catch {
    toast.displayError({ message: 'Impossible de quitter le voyage.' })
    return false
  }
  toast.displaySuccess({ message: 'Tu as quitté le voyage.', hideCloseButton: true })
  router.push({ name: RouteName.TRIP_PLANS })
  return true
}

const openParticipants = () => {
  if (!plan.value) return
  open({
    component: ModalManageParticipants,
    componentProps: {
      participants: plan.value.participants,
      // Créateur : gère les participants ; les autres voient la liste et peuvent quitter.
      canManage: plan.value.isOwner,
      meParticipantId: plan.value.meParticipantId,
      onLeave: leavePlan,
      // Liste à jour après chaque changement (le plan est rechargé).
      liveParticipants: () => plan.value?.participants ?? [],
      onRename: async (participantId: number, displayName: string) => renameParticipant(planId.value, participantId, displayName),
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

// ─── Conseils (bouton « ? ») : ceux des zones affichées, dans l'ordre (étapes, puis leur contenu une
// fois une étape ajoutée : À visiter, conseillées, journée, adresse, hébergement ; puis le reste) ─────
const showTour = ref(false)
const activeTourSteps = ref<GuidedTourStep[]>([])
const tourSteps: GuidedTourStep[] = [
  {
    selector: '[data-tour="trip-plan-add-block"]',
    title: 'Ajoute tes étapes',
    text: 'Une ville ou un lieu de ton voyage, avec ses dates. Dans chaque étape, recherche un restaurant, un musée, un hôtel... il s\'ajoute directement sur la carte. Glisse les étapes pour changer leur ordre.'
  },
  {
    selector: '[data-tour="trip-plan-pool"]',
    title: 'À visiter',
    text: 'Les adresses et billets pas encore placés dans un jour. Recherche un lieu (ou ajoute-le à la main s\'il n\'est pas trouvé), puis glisse-le dans un moment de la journée.'
  },
  {
    selector: '[data-tour="trip-plan-recos"]',
    title: 'Adresses conseillées',
    text: 'Tes adresses et celles de la communauté autour de l\'étape, par catégorie : touche + pour en ajouter une à ton voyage.'
  },
  {
    selector: '[data-tour="trip-plan-day"]',
    title: 'Ta journée',
    text: 'Matin, midi, après-midi, soir, et « À caler » pour ce qui n\'a pas d\'heure. Glisse les adresses et billets pour les ordonner, et ajoute des notes au jour.'
  },
  {
    selector: '[data-tour="trip-plan-place"]',
    title: 'Chaque adresse',
    text: 'Touche sa pastille de couleur pour changer la catégorie. Ajoute une note, un prix (par personne ou total), indique qui vient, et joins un billet avec le trombone.'
  },
  {
    selector: '[data-tour="trip-plan-stay"]',
    title: 'Hébergement',
    text: 'L\'hôtel ou le logement de chaque nuit : arrivée, nombre de nuits, horaires, prix, lien et réservation en PDF.'
  },
  {
    selector: '[data-tour="trip-plan-add-transfer"]',
    title: 'Ajoute tes trajets',
    text: 'Train, avion, bus, bateau ou voiture entre deux étapes, avec la date, les horaires et le prix. En voiture : location, carburant et péages. Tu peux y joindre tes billets en PDF.'
  },
  {
    selector: '[data-tour="trip-plan-add-note"]',
    title: 'Ajoute une note libre',
    text: 'Pour un rappel entre deux étapes, comme réserver un train — avec son propre coût si besoin.'
  },
  {
    selector: '[data-tour="trip-plan-view"]',
    title: 'Itinéraire, carte ou calendrier',
    text: 'Ton voyage jour par jour (matin, midi, après-midi, soir), toutes tes adresses sur une carte avec les lieux conseillés autour, ou un calendrier heure par heure à exporter dans ton agenda. Glisse les adresses d\'un jour à l\'autre dans l\'itinéraire.'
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
  },
  {
    selector: '[data-tour="trip-plan-preview"]',
    title: 'Aperçu, PDF et partage',
    text: 'Ton itinéraire complet en lecture seule : exporte-le en PDF (avec tes billets à la fin) ou partage un lien public, lisible sans compte.'
  }
]
const onTourDone = () => {
  showTour.value = false
}

// Bouton « ? » : conseils des zones présentes (vue Itinéraire), dans l'ordre.
const openTips = async () => {
  if (view.value !== 'itinerary') {
    view.value = 'itinerary'
    await nextTick()
  }
  activeTourSteps.value = tourSteps.filter((step) => document.querySelector(step.selector))
  if (activeTourSteps.value.length) showTour.value = true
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

.trip-transfer-first {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  width: calc(100% - 22px);
  margin: 0 0 12px 22px;
  padding: 9px;
  border-radius: var(--pm-radius-md);
  border: 1px dashed rgba(var(--v-theme-primary), var(--pm-alpha-50));
  background: none;
  color: rgb(var(--v-theme-primary));
  font-size: var(--pm-text-sm);
  font-weight: 700;
  cursor: pointer;
}

.trip-transfer-first:hover {
  background: rgba(var(--v-theme-primary), var(--pm-alpha-8));
}

.trip-itinerary-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin: 0 4px 12px;
}

.trip-itinerary-head__label {
  font-size: var(--pm-text-xs);
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

.trip-itinerary-head__count {
  font-size: var(--pm-text-sm);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

/* Frise : un fil vertical relie les étapes, une pastille devant chacune. */
.trip-itinerary {
  position: relative;
  padding-left: 22px;
}

.trip-itinerary::before {
  content: '';
  position: absolute;
  left: 7px;
  top: 18px;
  bottom: 18px;
  width: 2px;
  border-radius: 2px;
  background: linear-gradient(to bottom, rgba(var(--v-theme-primary), var(--pm-alpha-50)), rgba(var(--v-theme-primary), var(--pm-alpha-18)));
}

.trip-itinerary > :deep(*) {
  position: relative;
}

.trip-itinerary > :deep(*)::before {
  content: '';
  position: absolute;
  left: -21px;
  top: 18px;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  border: 3px solid rgb(var(--v-theme-surface));
  background: rgb(var(--v-theme-primary));
  box-shadow: var(--pm-ring-focus);
}

.trip-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 32px 20px;
  margin-bottom: 16px;
  border-radius: var(--pm-radius-xl);
  border: 1px dashed rgba(var(--v-border-color), 0.35);
  text-align: center;
}

.trip-empty__icon {
  display: grid;
  place-items: center;
  width: 56px;
  height: 56px;
  margin-bottom: 4px;
  border-radius: 50%;
  color: rgb(var(--v-theme-primary));
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
}

.trip-empty__title {
  font-size: var(--pm-text-lg);
  font-weight: 800;
}

.trip-empty__text {
  max-width: 340px;
  font-size: var(--pm-text-md);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.trip-add-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding-left: 22px;
}

/* Bascule Itinéraire / Carte. */
/* Itinéraire à gauche, « Ajouter des adresses » à droite (collé sous la barre du voyage). */
.trip-archived {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px 12px;
  margin-bottom: 16px;
  padding: 10px 14px;
  border-radius: var(--pm-radius-lg);
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-4));
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-75));
  font-size: var(--pm-text-md);
}

.trip-archived span {
  flex: 1 1 220px;
}

.trip-plan-split {
  display: flex;
  align-items: flex-start;
  gap: 24px;
}

.trip-plan-split__panel {
  flex: 1 1 58%;
  min-width: 0;
}

.trip-plan-split__side {
  flex: 0 0 40%;
  min-width: 360px;
  max-width: 560px;
  position: sticky;
  top: 104px;
}

.trip-side {
  max-height: calc(100vh - 4rem - 120px);
  overflow-y: auto;
  padding: 16px;
  border-radius: var(--pm-radius-xl);
  background: rgb(var(--v-theme-surface));
  border: 1px solid rgba(var(--v-border-color), 0.1);
  box-shadow: var(--pm-shadow-lg);
}

.trip-side__head {
  margin-bottom: 12px;
}

.trip-side__title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: var(--pm-text-lg);
  font-weight: 800;
}

.trip-side__title .v-icon {
  color: rgb(var(--v-theme-primary));
}

.trip-side__stages {
  display: flex;
  gap: 6px;
  overflow-x: auto;
  margin-top: 10px;
  padding-bottom: 2px;
}

.trip-side__stage {
  flex-shrink: 0;
  padding: 5px 12px;
  border-radius: var(--pm-radius-pill);
  border: 1px solid rgba(var(--v-border-color), 0.2);
  background: none;
  color: inherit;
  font-size: var(--pm-text-sm);
  font-weight: 700;
  cursor: pointer;
}

.trip-side__stage--active {
  border-color: rgb(var(--v-theme-primary));
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
  color: rgb(var(--v-theme-primary));
}

.trip-side__empty {
  margin: 0;
  font-size: var(--pm-text-md);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

@media (max-width: 1100px) {
  .trip-plan-split {
    flex-direction: column;
    align-items: stretch;
  }

  .trip-plan-split__side {
    position: static;
    min-width: 0;
    max-width: none;
  }

  .trip-side {
    max-height: none;
  }
}
</style>
