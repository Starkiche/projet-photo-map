import type { InjectionKey } from 'vue'
import type { ITripDayNote, ITripPlace, ITripTicket, ITripTimeOfDay } from './interfaces/ITripPlan'
import type { IPlaceDropTarget } from './tripPlaceDrag'

// Agenda d'une étape : dans un moment d'une journée (ou « À caler », ou « À visiter »), adresses et
// billets forment UNE liste, dans l'ordre choisi (un train avant une adresse, un autre après).
// L'ordre est la `position` commune des deux (cf. PATCH …/agenda-order côté serveur).

export type IAgendaEntry =
  | { key: string; kind: 'place'; id: number; position: number; place: ITripPlace }
  | { key: string; kind: 'ticket'; id: number; position: number; ticket: ITripTicket }
  | { key: string; kind: 'note'; id: number; position: number; note: ITripDayNote }

export const placeEntry = (place: ITripPlace): IAgendaEntry => ({ key: `place-${place.id}`, kind: 'place', id: place.id, position: place.position, place })
export const ticketEntry = (ticket: ITripTicket): IAgendaEntry => ({
  key: `ticket-${ticket.id}`,
  kind: 'ticket',
  id: ticket.id,
  position: ticket.position,
  ticket
})

export const noteEntry = (note: ITripDayNote): IAgendaEntry => ({ key: `note-${note.id}`, kind: 'note', id: note.id, position: note.position, note })

// Adresses, billets et notes du jour mêlés, par position (à égalité : billets, adresses, puis notes ;
// ordre stable).
export const toAgendaEntries = (places: ITripPlace[], tickets: ITripTicket[], notes: ITripDayNote[] = []): IAgendaEntry[] =>
  [...tickets.map(ticketEntry), ...places.map(placeEntry), ...notes.map(noteEntry)].sort((a, b) => a.position - b.position)

// Toutes les listes d'une même étape (moments, « À caler », « À visiter ») partagent ce groupe.
export const agendaGroup = (itemId: number) => `trip-agenda-${itemId}`
export const AGENDA_HANDLE = '.trip-place-drag-handle, .trip-ticket-drag-handle, .trip-note-drag-handle'
export const agendaEntryKey = (entry: IAgendaEntry) => entry.key

type AgendaChange = {
  added?: { element: IAgendaEntry; newIndex: number }
  moved?: { element: IAgendaEntry; oldIndex: number; newIndex: number }
}

// Événement `change` de vuedraggable sur une liste (affichée telle quelle) : élément arrivé d'une
// autre liste → déplacement (nouvel ordre de la liste) ; déplacé dans la liste → nouvel ordre.
export const handleAgendaChange = (
  list: IAgendaEntry[],
  change: AgendaChange,
  onMove: (entry: IAgendaEntry, ordered: IAgendaEntry[]) => void,
  onReorder: (ordered: IAgendaEntry[]) => void
) => {
  if (change.added) {
    const ordered = list.filter((e) => e.key !== change.added!.element.key)
    ordered.splice(change.added.newIndex, 0, change.added.element)
    onMove(change.added.element, ordered)
  } else if (change.moved) {
    const ordered = [...list]
    const [moved] = ordered.splice(change.moved.oldIndex, 1)
    if (moved) ordered.splice(change.moved.newIndex, 0, moved)
    onReorder(ordered)
  }
}

export type { AgendaChange }

// Fourni par TripPlanDetailPage.vue : déplacer un élément (vers un jour / moment, ou « À visiter »)
// et enregistrer l'ordre d'une liste.
export interface ITripAgendaActions {
  move: (itemId: number, entry: IAgendaEntry, target: IPlaceDropTarget, ordered: IAgendaEntry[]) => void
  reorder: (itemId: number, ordered: IAgendaEntry[]) => void
}
export const TRIP_AGENDA_KEY: InjectionKey<ITripAgendaActions> = Symbol('tripAgenda')

export type { ITripTimeOfDay }

// Liste « À visiter » : refuse les notes glissées depuis un jour (une note a toujours un jour).
// Élément déplacé = racine du composant : `.day-note` pour une note (TripDayNote.vue).
export const acceptsEntry = (_to: unknown, _from: unknown, dragged: HTMLElement) => !dragged.classList.contains('day-note')
