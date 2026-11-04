import type { ITripFileOwner } from '@/services/tripPlansService'
import type { InjectionKey, Ref } from 'vue'
import type { ITripDayNoteInput, ITripPlace, ITripStay, ITripTicket, ITripTimeOfDay } from './interfaces/ITripPlan'

// Glisser-déposer des adresses d'une étape entre « À visiter » (sans jour ni moment) et les moments
// des jours de l'agenda (TripPlacePool.vue, TripDayCard.vue) : toutes les listes d'une même étape
// partagent ce groupe (pas de déplacement d'une étape à l'autre).
export const placeDragGroup = (itemId: number) => `trip-places-${itemId}`
export const ticketDragGroup = (itemId: number) => `trip-tickets-${itemId}`

export interface IPlaceDropTarget {
  dayDate: string | null
  timeOfDay: ITripTimeOfDay | null
}

type DraggableChange = {
  added?: { element: { id: number }; newIndex: number }
  moved?: { element: { id: number }; oldIndex: number; newIndex: number }
}

// Événement `change` de vuedraggable sur une liste (affichée telle quelle, jamais modifiée sur
// place) : adresse arrivée d'une autre liste → déplacement (nouvel ordre de cette liste) ;
// déplacée dans la liste → simple réordonnancement. Le départ d'une liste (`removed`) est ignoré :
// l'arrivée suffit.
export const handlePlaceListChange = (
  list: (ITripPlace | ITripTicket)[],
  change: DraggableChange,
  onMove: (placeId: number, orderedIds: number[]) => void,
  onReorder: (orderedIds: number[]) => void
) => {
  const ids = list.map((p) => p.id)
  if (change.added) {
    const placeId = change.added.element.id
    const order = ids.filter((id) => id !== placeId)
    order.splice(change.added.newIndex, 0, placeId)
    onMove(placeId, order)
  } else if (change.moved) {
    const [moved] = ids.splice(change.moved.oldIndex, 1)
    if (moved !== undefined) ids.splice(change.moved.newIndex, 0, moved)
    onReorder(ids)
  }
}

// Fournis par TripBlockCard.vue à ses listes (À visiter, jours) : identifiant du voyage (fichiers
// des billets) et type d'élément en cours de glisser-déposer (zones de dépôt des billets visibles
// seulement pendant qu'on glisse un billet).
export const TRIP_PLAN_ID_KEY: InjectionKey<number> = Symbol('tripPlanId')
export const TRIP_DRAGGING_KIND_KEY: InjectionKey<Ref<'place' | 'ticket' | null>> = Symbol('tripDraggingKind')

// « J'y vais » (TripParticipants.vue) : participant du compte connecté, et inscription / désinscription
// d'un participant à une adresse ou un billet (fournis par TripPlanDetailPage.vue).
export const TRIP_ME_PARTICIPANT_KEY: InjectionKey<Ref<number | null>> = Symbol('tripMeParticipant')
export const TRIP_JOIN_KEY: InjectionKey<(kind: 'place' | 'ticket' | 'stay', id: number, join: boolean, participantId?: number) => void> =
  Symbol('tripJoin')
export const TRIP_JOIN_EVERYONE_KEY: InjectionKey<(kind: 'place' | 'ticket' | 'stay', id: number, everyone: boolean) => void> = Symbol('tripJoinEveryone')

// Fichiers des billets et notes des journées (fournis par TripPlanDetailPage.vue) : utilisés
// directement par TripTicketRow.vue et TripDayCard.vue.
// Fichiers joints à un billet (`ticket`), une adresse (`place`) ou un hébergement (`stay`).
export interface ITripFilesActions {
  upload: (kind: ITripFileOwner, ownerId: number, file: File, participantId?: number) => Promise<unknown>
  assign: (kind: ITripFileOwner, ownerId: number, fileId: number, participantId: number | null) => Promise<unknown>
  remove: (kind: ITripFileOwner, ownerId: number, fileId: number) => Promise<unknown>
}
export const TRIP_FILES_KEY: InjectionKey<ITripFilesActions> = Symbol('tripFiles')

export interface ITripDayNotesActions {
  add: (itemId: number, dayDate: string, timeOfDay: ITripTimeOfDay | null, data: ITripDayNoteInput & { text: string }) => Promise<unknown>
  update: (noteId: number, data: ITripDayNoteInput) => Promise<unknown>
  remove: (noteId: number) => Promise<unknown>
}
export const TRIP_DAY_NOTES_KEY: InjectionKey<ITripDayNotesActions> = Symbol('tripDayNotes')

// Hébergements (fournis par TripPlanDetailPage.vue) : fenêtre d'ajout / de modification pour une
// nuit (`nightDate`, ISO), suppression.
export interface ITripStaysActions {
  edit: (itemId: number, nightDate: string, stay?: ITripStay) => void
  remove: (stayId: number) => Promise<unknown>
}
export const TRIP_STAYS_KEY: InjectionKey<ITripStaysActions> = Symbol('tripStays')
