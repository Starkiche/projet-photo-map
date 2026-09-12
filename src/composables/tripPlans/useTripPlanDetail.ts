import { tripPlansService } from '@/services/tripPlansService'
import type { ITripItemType, ITripPlanDetail, ITripTimeOfDay, ITripTransportType } from '@/views/tripPlansPage/interfaces/ITripPlan'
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
      plan.value = await tripPlansService.getById(id)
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
      latitude: number
      longitude: number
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
      dayDate?: string
      timeOfDay?: ITripTimeOfDay
    }
  ) => withReload(id, () => tripPlansService.updatePlace(id, placeId, data), 'Erreur lors de la modification du lieu')

  const removePlace = (id: number, placeId: number) =>
    withReload(id, () => tripPlansService.removePlace(id, placeId), 'Erreur lors de la suppression du lieu')

  const reorderPlaces = (id: number, itemId: number, orderedIds: number[]) =>
    withReload(id, () => tripPlansService.reorderPlaces(id, itemId, orderedIds), 'Erreur lors du réordonnancement des lieux')

  const addTicket = (
    id: number,
    itemId: number,
    data: {
      dayDate: string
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
      dayDate?: string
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
  ) => withReload(id, () => tripPlansService.updateTicket(id, ticketId, data), 'Erreur lors de la modification du billet')

  const removeTicket = (id: number, ticketId: number) =>
    withReload(id, () => tripPlansService.removeTicket(id, ticketId), 'Erreur lors de la suppression du billet')

  const reorderTickets = (id: number, itemId: number, orderedIds: number[]) =>
    withReload(id, () => tripPlansService.reorderTickets(id, itemId, orderedIds), 'Erreur lors du réordonnancement des billets')

  const addParticipant = (id: number, data: { displayName?: string; username?: string }) =>
    withReload(id, async () => void (await tripPlansService.addParticipant(id, data)), "Erreur lors de l'ajout du participant")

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
    addTicket,
    updateTicket,
    removeTicket,
    reorderTickets,
    addParticipant,
    removeParticipant,
    linkParticipant
  }
}
