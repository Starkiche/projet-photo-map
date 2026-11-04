import { tripPlansService, type ITripFileOwner } from '@/services/tripPlansService'
import type { ITripDayNoteInput, ITripItemType, ITripPlace, ITripPlanDetail, ITripPriceMode, ITripStayInput, ITripTimeOfDay, ITripTransportType } from '@/views/tripPlansPage/interfaces/ITripPlan'
import type { IAgendaEntry } from '@/views/tripPlansPage/tripAgenda'
import { timeOfDayFromClock } from '@/views/tripPlansPage/tripTimeOfDay'
import { ref } from 'vue'
import useToast from '../utils/useToast'

// Toutes les mutations rechargent le plan en entier après coup plutôt que de patcher l'état local
// morceau par morceau : le budget (calculé côté backend à partir de TOUS les items/lieux) doit de
// toute façon être recalculé à chaque changement, autant repartir d'un état serveur toujours
// cohérent plutôt que de risquer une désynchronisation entre plusieurs mises à jour locales.
export const useTripPlanDetail = () => {
  const toast = useToast()
  const isLoading = ref(false)
  const plan = ref<ITripPlanDetail | null>(null)

  const load = async (id: number) => {
    isLoading.value = true
    try {
      const loaded = await tripPlansService.getById(id)
      // Serveur pas encore à jour (listes ajoutées depuis : notes, hébergements, fichiers) : listes
      // vides plutôt qu'une page cassée.
      for (const item of loaded.items) {
        item.dayNotes ??= []
        item.stays ??= []
        item.tickets ??= []
        item.places ??= []
        for (const ticket of item.tickets) ticket.files ??= []
        for (const place of item.places) place.files ??= []
        for (const stay of item.stays) stay.files ??= []
      }
      plan.value = loaded
    } catch (err) {
      toast.displayError({ message: `Erreur lors du chargement du plan: ${err instanceof Error ? err.message : String(err)}` })
    } finally {
      isLoading.value = false
    }
  }

  const withReload = async (id: number, action: () => Promise<void>, errorMessage: string) => {
    try {
      await action()
      await load(id)
      return true
    } catch (err) {
      toast.displayError({ message: `${errorMessage}: ${err instanceof Error ? err.message : String(err)}` })
      return false
    }
  }

  const updatePlan = (id: number, data: { title?: string; startDate?: string | null; endDate?: string | null }) =>
    withReload(id, () => tripPlansService.update(id, data), 'Erreur lors de la modification du plan')

  const addItem = (
    id: number,
    data: {
      type: ITripItemType
      title?: string
      startDate?: string
      endDate?: string
      noteText?: string
      transportType?: ITripTransportType
      latitude?: number
      longitude?: number
      afterItemId?: number
      atStart?: boolean
      departurePlace?: string
      arrivalPlace?: string
      dayDate?: string
    }
  ) => withReload(id, async () => void (await tripPlansService.addItem(id, data)), "Erreur lors de l'ajout du bloc/note")

  const updateItem = (
    id: number,
    itemId: number,
    data: {
      title?: string
      startDate?: string
      endDate?: string
      noteText?: string
      transportType?: string | null
      amount?: number | null
      currency?: string
      payerParticipantIds?: number[]
    }
  ) => withReload(id, () => tripPlansService.updateItem(id, itemId, data), 'Erreur lors de la modification')

  const removeItem = (id: number, itemId: number) =>
    withReload(id, () => tripPlansService.removeItem(id, itemId), 'Erreur lors de la suppression')

  const reorderItems = (id: number, orderedIds: number[]) =>
    withReload(id, () => tripPlansService.reorderItems(id, orderedIds), 'Erreur lors du réordonnancement')

  const addPlace = (
    id: number,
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
      timeOfDay?: ITripTimeOfDay
    }
  ) => withReload(id, async () => void (await tripPlansService.addPlace(id, itemId, data)), "Erreur lors de l'ajout du lieu")

  const updatePlace = (
    id: number,
    placeId: number,
    data: {
      noteText?: string
      amount?: number | null
      currency?: string
      payerParticipantIds?: number[]
      priceMode?: ITripPriceMode
      dayDate?: string
      timeOfDay?: ITripTimeOfDay
      typeOfAdress?: string[]
      startTime?: string | null
      endTime?: string | null
    }
  ) => withReload(id, () => tripPlansService.updatePlace(id, placeId, data), 'Erreur lors de la modification du lieu')

  const removePlace = (id: number, placeId: number) =>
    withReload(id, () => tripPlansService.removePlace(id, placeId), 'Erreur lors de la suppression du lieu')

  // Adresse avec horaire glissée vers un autre moment (ou « À caler », « À visiter ») : son horaire
  // ne correspond plus, il est effacé. Vers le même moment d'un autre jour : gardé.
  const placeMoveTarget = (place: ITripPlace | undefined, target: { dayDate: string | null; timeOfDay: ITripTimeOfDay | null }) => {
    const clock = place?.startTime ?? place?.endTime
    const keeps = clock && target.dayDate && target.timeOfDay === timeOfDayFromClock(clock)
    if (!place || !(place.startTime || place.endTime) || keeps) return target
    place.startTime = undefined
    place.endTime = undefined
    return { ...target, startTime: null, endTime: null }
  }

  // Adresse glissée vers un autre jour / moment (ou vers « À visiter » : sans jour ni moment) :
  // déplacée tout de suite à l'écran, puis enregistrée (jour + moment, puis ordre de la liste
  // d'arrivée) et le plan rechargé.
  const movePlace = (
    id: number,
    itemId: number,
    placeId: number,
    target: { dayDate: string | null; timeOfDay: ITripTimeOfDay | null },
    orderedIds: number[]
  ) => {
    const item = plan.value?.items.find((i) => i.id === itemId)
    const place = item?.places.find((p) => p.id === placeId)
    const payload = placeMoveTarget(place, target)
    if (item && place) {
      place.dayDate = target.dayDate ?? undefined
      place.timeOfDay = target.timeOfDay ?? undefined
      orderedIds.forEach((pid, index) => {
        const p = item.places.find((x) => x.id === pid)
        if (p) p.position = index
      })
      item.places = [...item.places].sort((a, b) => a.position - b.position)
    }
    return withReload(
      id,
      async () => {
        await tripPlansService.updatePlace(id, placeId, payload)
        await tripPlansService.reorderPlaces(id, itemId, orderedIds)
      },
      "Erreur lors du déplacement de l'adresse"
    )
  }

// Agenda : positions communes des adresses et billets d'une liste, appliquées tout de suite.
  const applyAgendaOrder = (itemId: number, ordered: IAgendaEntry[]) => {
    const item = plan.value?.items.find((i) => i.id === itemId)
    if (!item) return
    ordered.forEach((entry, index) => {
      const element =
        entry.kind === 'place'
          ? item.places.find((p) => p.id === entry.id)
          : entry.kind === 'note'
            ? item.dayNotes.find((n) => n.id === entry.id)
            : item.tickets.find((t) => t.id === entry.id)
      if (element) element.position = index
    })
    item.places = [...item.places].sort((a, b) => a.position - b.position)
    item.tickets = [...item.tickets].sort((a, b) => a.position - b.position)
    item.dayNotes = [...item.dayNotes].sort((a, b) => a.position - b.position)
  }
  const agendaPayload = (ordered: IAgendaEntry[]) => ordered.map((e) => ({ kind: e.kind, id: e.id }))

  // Adresse ou billet glissé vers un autre jour / moment (ou « À visiter ») : jour + moment, puis
  // ordre de la liste d'arrivée.
  const moveAgendaEntry = (
    id: number,
    itemId: number,
    entry: IAgendaEntry,
    target: { dayDate: string | null; timeOfDay: ITripTimeOfDay | null },
    ordered: IAgendaEntry[]
  ) => {
    const item = plan.value?.items.find((i) => i.id === itemId)
    const element =
      entry.kind === 'place'
        ? item?.places.find((p) => p.id === entry.id)
        : entry.kind === 'note'
          ? item?.dayNotes.find((n) => n.id === entry.id)
          : item?.tickets.find((t) => t.id === entry.id)
    // Une note a toujours un jour : pas vers « À visiter ».
    if (entry.kind === 'note' && !target.dayDate) return Promise.resolve()
    const placePayload = entry.kind !== 'ticket' ? placeMoveTarget(element as ITripPlace | undefined, target) : target
    if (element) {
      if (entry.kind === 'note') (element as { dayDate: string }).dayDate = target.dayDate!
      else element.dayDate = target.dayDate ?? undefined
      element.timeOfDay = target.timeOfDay ?? undefined
    }
    applyAgendaOrder(itemId, ordered)
    return withReload(
      id,
      async () => {
        if (entry.kind === 'place') await tripPlansService.updatePlace(id, entry.id, placePayload)
        else if (entry.kind === 'note') await tripPlansService.updateDayNote(id, entry.id, { ...placePayload, dayDate: target.dayDate! })
        else await tripPlansService.updateTicket(id, entry.id, target)
        await tripPlansService.reorderAgenda(id, itemId, agendaPayload(ordered))
      },
      'Erreur lors du déplacement'
    )
  }

  const reorderAgenda = (id: number, itemId: number, ordered: IAgendaEntry[]) => {
    applyAgendaOrder(itemId, ordered)
    return withReload(id, () => tripPlansService.reorderAgenda(id, itemId, agendaPayload(ordered)), 'Erreur lors du réordonnancement')
  }

    const reorderPlaces = (id: number, itemId: number, orderedIds: number[]) =>
    withReload(id, () => tripPlansService.reorderPlaces(id, itemId, orderedIds), 'Erreur lors du réordonnancement des lieux')

  const addTicket = (
    id: number,
    itemId: number,
    data: {
      dayDate?: string
      timeOfDay?: ITripTimeOfDay
      transportType?: ITripTransportType
      departurePlace?: string
      arrivalPlace?: string
      departureTime?: string
      arrivalTime?: string
      noteText?: string
    }
  ) => withReload(id, async () => void (await tripPlansService.addTicket(id, itemId, data)), "Erreur lors de l'ajout du billet")

  const updateTicket = (
    id: number,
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
      priceMode?: ITripPriceMode
      dayDate?: string | null
      fuelAmount?: number | null
      tollAmount?: number | null
      rentalAmount?: number | null
    }
  ) => withReload(id, () => tripPlansService.updateTicket(id, ticketId, data), 'Erreur lors de la modification du billet')

  const removeTicket = (id: number, ticketId: number) =>
    withReload(id, () => tripPlansService.removeTicket(id, ticketId), 'Erreur lors de la suppression du billet')

  // Billet glissé vers un autre jour / moment, ou remis dans « À visiter » (même principe que movePlace).
  const moveTicket = (
    id: number,
    itemId: number,
    ticketId: number,
    target: { dayDate: string | null; timeOfDay: ITripTimeOfDay | null },
    orderedIds: number[]
  ) => {
    const item = plan.value?.items.find((i) => i.id === itemId)
    const ticket = item?.tickets.find((t) => t.id === ticketId)
    if (item && ticket) {
      ticket.dayDate = target.dayDate ?? undefined
      ticket.timeOfDay = target.timeOfDay ?? undefined
      orderedIds.forEach((tid, index) => {
        const t = item.tickets.find((x) => x.id === tid)
        if (t) t.position = index
      })
      item.tickets = [...item.tickets].sort((a, b) => a.position - b.position)
    }
    return withReload(
      id,
      async () => {
        await tripPlansService.updateTicket(id, ticketId, target)
        await tripPlansService.reorderTickets(id, itemId, orderedIds)
      },
      'Erreur lors du déplacement du billet'
    )
  }

  // « J'y vais » / « Je n'y vais plus » : affiché tout de suite, puis enregistré (budget recalculé).
  const findJoinable = (kind: 'place' | 'ticket' | 'stay', elementId: number) => {
    for (const item of plan.value?.items ?? []) {
      const list = kind === 'place' ? item.places : kind === 'ticket' ? item.tickets : item.stays
      const element = list.find((e) => e.id === elementId)
      if (element) return element
    }
    return undefined
  }

  const joinItem = (id: number, kind: 'place' | 'ticket' | 'stay', elementId: number, join: boolean, participantId?: number) => {
    const target = participantId ?? plan.value?.meParticipantId
    const element = findJoinable(kind, elementId)
    if (element && target) {
      const current = element.payerParticipantIds ?? []
      element.payerParticipantIds = join ? [...new Set([...current, target])] : current.filter((pid) => pid !== target)
    }
    return withReload(id, async () => void (await tripPlansService.join(id, kind, elementId, join, participantId)), "Erreur lors de l'inscription")
  }

  // « Tout le monde » / « Personne » : affiché tout de suite, puis enregistré.
  const joinEveryone = (id: number, kind: 'place' | 'ticket' | 'stay', elementId: number, everyone: boolean) => {
    const allIds = plan.value?.participants.map((p) => p.id) ?? []
    const element = findJoinable(kind, elementId)
    if (element) element.payerParticipantIds = everyone ? [...allIds] : []
    return withReload(id, async () => void (await tripPlansService.joinEveryone(id, kind, elementId, everyone)), "Erreur lors de l'inscription")
  }

  // Hébergements (une nuit ou plus).
  const addStay = (id: number, itemId: number, data: ITripStayInput) =>
    withReload(id, () => tripPlansService.addStay(id, itemId, data), "Erreur lors de l'ajout de l'hébergement")

  const updateStay = (id: number, stayId: number, data: ITripStayInput) =>
    withReload(id, () => tripPlansService.updateStay(id, stayId, data), "Erreur lors de la modification de l'hébergement")

  const removeStay = (id: number, stayId: number) =>
    withReload(id, () => tripPlansService.removeStay(id, stayId), "Erreur lors de la suppression de l'hébergement")

  // Fichiers d'un billet ou d'une adresse.
  const uploadFile = (id: number, kind: ITripFileOwner, ownerId: number, file: File, participantId?: number) =>
    withReload(id, () => tripPlansService.uploadFile(id, kind, ownerId, file, participantId), "Erreur lors de l'envoi du fichier")

  const updateFile = (id: number, kind: ITripFileOwner, ownerId: number, fileId: number, participantId: number | null) =>
    withReload(id, () => tripPlansService.updateFile(id, kind, ownerId, fileId, participantId), 'Erreur lors de la modification du fichier')

  const removeFile = (id: number, kind: ITripFileOwner, ownerId: number, fileId: number) =>
    withReload(id, () => tripPlansService.removeFile(id, kind, ownerId, fileId), 'Erreur lors de la suppression du fichier')

  // Notes d'une journée.
  const addDayNote = (id: number, itemId: number, data: ITripDayNoteInput & { dayDate: string; timeOfDay: ITripTimeOfDay | null; text: string }) =>
    withReload(id, () => tripPlansService.addDayNote(id, itemId, data), "Erreur lors de l'ajout de la note")

  const updateDayNote = (id: number, noteId: number, data: ITripDayNoteInput) =>
    withReload(id, () => tripPlansService.updateDayNote(id, noteId, data), 'Erreur lors de la modification de la note')

  const removeDayNote = (id: number, noteId: number) =>
    withReload(id, () => tripPlansService.removeDayNote(id, noteId), 'Erreur lors de la suppression de la note')

  const reorderTickets = (id: number, itemId: number, orderedIds: number[]) =>
    withReload(id, () => tripPlansService.reorderTickets(id, itemId, orderedIds), 'Erreur lors du réordonnancement des billets')

  const addParticipant = (id: number, data: { displayName?: string; username?: string }) =>
    withReload(id, async () => void (await tripPlansService.addParticipant(id, data)), "Erreur lors de l'ajout du participant")

  const renameParticipant = (id: number, participantId: number, displayName: string) =>
    withReload(id, () => tripPlansService.renameParticipant(id, participantId, displayName), 'Erreur lors du renommage du participant')

  const removeParticipant = (id: number, participantId: number) =>
    withReload(id, () => tripPlansService.removeParticipant(id, participantId), 'Erreur lors de la suppression du participant')

  const linkParticipant = (id: number, participantId: number, username: string) =>
    withReload(id, () => tripPlansService.linkParticipant(id, participantId, username), "Erreur lors de l'association du compte")

  return {
    isLoading,
    plan,
    load,
    updatePlan,
    addItem,
    updateItem,
    removeItem,
    reorderItems,
    addPlace,
    updatePlace,
    removePlace,
    reorderPlaces,
    movePlace,
    moveAgendaEntry,
    reorderAgenda,
    addTicket,
    updateTicket,
    removeTicket,
    reorderTickets,
    moveTicket,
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
  }
}
