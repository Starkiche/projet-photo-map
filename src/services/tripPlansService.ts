import axios from 'axios'
import type {
  ITripItemType,
  ITripPlanDetail,
  ITripPlanSummary,
  ITripRecommendedPlace,
  ITripTimeOfDay,
  ITripTransportType
} from '@/views/tripPlansPage/interfaces/ITripPlan'

const API_URL = import.meta.env.VITE_API_URL || '/api'

export const tripPlansService = {
  async create(data: { title?: string; destination: string; startDate?: string; endDate?: string; latitude?: number; longitude?: number }): Promise<{ id: number }> {
    const { data: result } = await axios.post<{ id: number }>(`${API_URL}/trip-plans`, data)
    return result
  },

  async browse(): Promise<ITripPlanSummary[]> {
    const { data } = await axios.get<ITripPlanSummary[]>(`${API_URL}/trip-plans`)
    return data
  },

  async getById(id: number): Promise<ITripPlanDetail> {
    const { data } = await axios.get<ITripPlanDetail>(`${API_URL}/trip-plans/${id}`)
    return data
  },

  async update(id: number, data: { title?: string; startDate?: string | null; endDate?: string | null }): Promise<void> {
    await axios.patch(`${API_URL}/trip-plans/${id}`, data)
  },

  async remove(id: number): Promise<void> {
    await axios.delete(`${API_URL}/trip-plans/${id}`)
  },

  async addItem(
    planId: number,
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
  ): Promise<{ id: number }> {
    const { data: result } = await axios.post<{ id: number }>(`${API_URL}/trip-plans/${planId}/items`, data)
    return result
  },

  async updateItem(
    planId: number,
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
  ): Promise<void> {
    await axios.patch(`${API_URL}/trip-plans/${planId}/items/${itemId}`, data)
  },

  async removeItem(planId: number, itemId: number): Promise<void> {
    await axios.delete(`${API_URL}/trip-plans/${planId}/items/${itemId}`)
  },

  async reorderItems(planId: number, orderedIds: number[]): Promise<void> {
    await axios.patch(`${API_URL}/trip-plans/${planId}/items/reorder`, { orderedIds })
  },

  async addPlace(
    planId: number,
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
  ): Promise<{ id: number }> {
    const { data: result } = await axios.post<{ id: number }>(`${API_URL}/trip-plans/${planId}/items/${itemId}/places`, data)
    return result
  },

  async updatePlace(
    planId: number,
    placeId: number,
    data: {
      noteText?: string
      amount?: number | null
      currency?: string
      payerParticipantIds?: number[]
      dayDate?: string
      timeOfDay?: ITripTimeOfDay
    }
  ): Promise<void> {
    await axios.patch(`${API_URL}/trip-plans/${planId}/places/${placeId}`, data)
  },

  async removePlace(planId: number, placeId: number): Promise<void> {
    await axios.delete(`${API_URL}/trip-plans/${planId}/places/${placeId}`)
  },

  async reorderPlaces(planId: number, itemId: number, orderedIds: number[]): Promise<void> {
    await axios.patch(`${API_URL}/trip-plans/${planId}/items/${itemId}/places/reorder`, { orderedIds })
  },

  async addTicket(
    planId: number,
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
  ): Promise<{ id: number }> {
    const { data: result } = await axios.post<{ id: number }>(`${API_URL}/trip-plans/${planId}/items/${itemId}/tickets`, data)
    return result
  },

  async updateTicket(
    planId: number,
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
  ): Promise<void> {
    await axios.patch(`${API_URL}/trip-plans/${planId}/tickets/${ticketId}`, data)
  },

  async removeTicket(planId: number, ticketId: number): Promise<void> {
    await axios.delete(`${API_URL}/trip-plans/${planId}/tickets/${ticketId}`)
  },

  async reorderTickets(planId: number, itemId: number, orderedIds: number[]): Promise<void> {
    await axios.patch(`${API_URL}/trip-plans/${planId}/items/${itemId}/tickets/reorder`, { orderedIds })
  },

  async recommendedPlaces(planId: number, itemId: number): Promise<ITripRecommendedPlace[]> {
    const { data } = await axios.get<ITripRecommendedPlace[]>(`${API_URL}/trip-plans/${planId}/items/${itemId}/recommended`)
    return data
  },

  async addParticipant(planId: number, data: { displayName?: string; username?: string }): Promise<{ id: number; hasAccount: boolean }> {
    const { data: result } = await axios.post<{ id: number; hasAccount: boolean }>(`${API_URL}/trip-plans/${planId}/participants`, data)
    return result
  },

  async removeParticipant(planId: number, participantId: number): Promise<void> {
    await axios.delete(`${API_URL}/trip-plans/${planId}/participants/${participantId}`)
  },

  async linkParticipant(planId: number, participantId: number, username: string): Promise<void> {
    await axios.patch(`${API_URL}/trip-plans/${planId}/participants/${participantId}/link`, { username })
  }
}
