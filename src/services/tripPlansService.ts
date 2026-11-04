import axios from 'axios'
import type {
  ITripItemType,
  ITripPlanDetail,
  ITripPlanSummary,
  ITripPriceMode,
  ITripRecommendedPlace,
  ITripStayInput,
  ITripTimeOfDay,
  ITripDayNoteInput,
  ITripTransportType
} from '@/views/tripPlansPage/interfaces/ITripPlan'

const API_URL = import.meta.env.VITE_API_URL || '/api'

// Fichiers joints : à un billet ou à une adresse.
export type ITripFileOwner = 'ticket' | 'place' | 'stay'
const FILE_OWNER_PATH: Record<ITripFileOwner, string> = { ticket: 'tickets', place: 'places', stay: 'stays' }

export const tripPlansService = {
  async create(data: { title?: string; destination?: string; startDate?: string; endDate?: string; latitude?: number; longitude?: number }): Promise<{ id: number; slug?: string }> {
    const { data: result } = await axios.post<{ id: number; slug?: string }>(`${API_URL}/trip-plans`, data)
    return result
  },

  async browse(): Promise<ITripPlanSummary[]> {
    const { data } = await axios.get<ITripPlanSummary[]>(`${API_URL}/trip-plans`)
    return data
  },

  // Lien public de l'aperçu (jeton aléatoire) : créé ou repris ; désactivé ; lu sans compte.
  async createPublicLink(id: number): Promise<string> {
    const { data } = await axios.post<{ token: string }>(`${API_URL}/trip-plans/${id}/public-link`)
    return data.token
  },

  async removePublicLink(id: number): Promise<void> {
    await axios.delete(`${API_URL}/trip-plans/${id}/public-link`)
  },

  async getPublic(token: string): Promise<ITripPlanDetail> {
    const { data } = await axios.get<ITripPlanDetail>(`${API_URL}/public/trip-plans/${encodeURIComponent(token)}`)
    return data
  },

  // Copie du voyage (« … (copie) »), dont on est le seul participant.
  async duplicate(id: number): Promise<{ id: number; slug?: string }> {
    const { data } = await axios.post<{ id: number; slug?: string }>(`${API_URL}/trip-plans/${id}/duplicate`)
    return data
  },

  // Adresse d'une page (slug, ou ancien numéro) → numéro du voyage ; null si inaccessible.
  async resolve(key: string): Promise<{ id: number; slug?: string } | null> {
    try {
      const { data } = await axios.get<{ id: number; slug?: string }>(`${API_URL}/trip-plans/resolve/${encodeURIComponent(key)}`)
      return data
    } catch {
      return null
    }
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
      // En tête de l'itinéraire (ex. trajet avant la 1re étape).
      atStart?: boolean
      // Trajet (« transfer ») : son billet.
      departurePlace?: string
      arrivalPlace?: string
      dayDate?: string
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
      latitude?: number
      longitude?: number
      addressText?: string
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
      priceMode?: ITripPriceMode
      // null : retire le jour / le moment (adresse remise dans « À visiter »).
      dayDate?: string | null
      timeOfDay?: ITripTimeOfDay | null
      typeOfAdress?: string[]
      // Heures « HH:MM » (null : effacée).
      startTime?: string | null
      endTime?: string | null
    }
  ): Promise<void> {
    await axios.patch(`${API_URL}/trip-plans/${planId}/places/${placeId}`, data)
  },

  // « J'y vais » / « Je n'y vais plus » (soi, ou `participantId`) sur une adresse ou un billet.
  async join(planId: number, kind: 'place' | 'ticket' | 'stay', id: number, join: boolean, participantId?: number): Promise<{ participantIds: number[] }> {
    const path = { place: 'places', ticket: 'tickets', stay: 'stays' }[kind]
    const { data } = await axios.post<{ participantIds: number[] }>(`${API_URL}/trip-plans/${planId}/${path}/${id}/join`, { join, participantId })
    return data
  },

  // Tout le monde (true) ou personne (false) sur une adresse ou un billet.
  async joinEveryone(planId: number, kind: 'place' | 'ticket' | 'stay', id: number, everyone: boolean): Promise<{ participantIds: number[] }> {
    const path = { place: 'places', ticket: 'tickets', stay: 'stays' }[kind]
    const { data } = await axios.post<{ participantIds: number[] }>(`${API_URL}/trip-plans/${planId}/${path}/${id}/join`, { everyone })
    return data
  },

  async removePlace(planId: number, placeId: number): Promise<void> {
    await axios.delete(`${API_URL}/trip-plans/${planId}/places/${placeId}`)
  },

// Ordre d'une liste de l'agenda (adresses et billets mêlés).
  async reorderAgenda(planId: number, itemId: number, entries: { kind: 'place' | 'ticket' | 'note'; id: number }[]): Promise<void> {
    await axios.patch(`${API_URL}/trip-plans/${planId}/items/${itemId}/agenda-order`, { entries })
  },

    async reorderPlaces(planId: number, itemId: number, orderedIds: number[]): Promise<void> {
    await axios.patch(`${API_URL}/trip-plans/${planId}/items/${itemId}/places/reorder`, { orderedIds })
  },

  async addTicket(
    planId: number,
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
  ): Promise<{ id: number }> {
    const { data: result } = await axios.post<{ id: number }>(`${API_URL}/trip-plans/${planId}/items/${itemId}/tickets`, data)
    return result
  },

  async updateTicket(
    planId: number,
    ticketId: number,
    data: {
      // null : billet remis dans « À visiter ».
      dayDate?: string | null
      timeOfDay?: ITripTimeOfDay | null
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
      fuelAmount?: number | null
      tollAmount?: number | null
      rentalAmount?: number | null
    }
  ): Promise<void> {
    await axios.patch(`${API_URL}/trip-plans/${planId}/tickets/${ticketId}`, data)
  },

  // Fichiers d'un billet ou d'une adresse (PDF ou image, rattachés ou non à un participant) : envoi,
  // contenu (privé, avec la session), rattachement, suppression.
  async uploadFile(planId: number, kind: ITripFileOwner, ownerId: number, file: File, participantId?: number): Promise<void> {
    const formData = new FormData()
    formData.append('file', file)
    if (participantId) formData.append('participantId', String(participantId))
    await axios.post(`${API_URL}/trip-plans/${planId}/${FILE_OWNER_PATH[kind]}/${ownerId}/files`, formData)
  },

  async getFile(planId: number, kind: ITripFileOwner, ownerId: number, fileId: number): Promise<Blob> {
    const { data } = await axios.get<Blob>(`${API_URL}/trip-plans/${planId}/${FILE_OWNER_PATH[kind]}/${ownerId}/files/${fileId}`, { responseType: 'blob' })
    return data
  },

  async updateFile(planId: number, kind: ITripFileOwner, ownerId: number, fileId: number, participantId: number | null): Promise<void> {
    await axios.patch(`${API_URL}/trip-plans/${planId}/${FILE_OWNER_PATH[kind]}/${ownerId}/files/${fileId}`, { participantId })
  },

  async removeFile(planId: number, kind: ITripFileOwner, ownerId: number, fileId: number): Promise<void> {
    await axios.delete(`${API_URL}/trip-plans/${planId}/${FILE_OWNER_PATH[kind]}/${ownerId}/files/${fileId}`)
  },

  // Hébergements d'une étape.
  async addStay(planId: number, itemId: number, data: ITripStayInput): Promise<void> {
    await axios.post(`${API_URL}/trip-plans/${planId}/items/${itemId}/stays`, data)
  },

  async updateStay(planId: number, stayId: number, data: ITripStayInput): Promise<void> {
    await axios.patch(`${API_URL}/trip-plans/${planId}/stays/${stayId}`, data)
  },

  async removeStay(planId: number, stayId: number): Promise<void> {
    await axios.delete(`${API_URL}/trip-plans/${planId}/stays/${stayId}`)
  },

  // Notes d'une journée (moment, ou « À caler » sans moment).
  async addDayNote(planId: number, itemId: number, data: ITripDayNoteInput & { dayDate: string; timeOfDay: ITripTimeOfDay | null; text: string }): Promise<void> {
    await axios.post(`${API_URL}/trip-plans/${planId}/items/${itemId}/day-notes`, data)
  },

  async updateDayNote(planId: number, noteId: number, data: ITripDayNoteInput): Promise<void> {
    await axios.patch(`${API_URL}/trip-plans/${planId}/day-notes/${noteId}`, data)
  },

  async removeDayNote(planId: number, noteId: number): Promise<void> {
    await axios.delete(`${API_URL}/trip-plans/${planId}/day-notes/${noteId}`)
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

  // Invitation : accepter (on peut modifier le voyage) ou refuser (retiré du voyage).
  async respondInvitation(planId: number, accept: boolean): Promise<void> {
    await axios.post(`${API_URL}/trip-plans/${planId}/invitation`, { accept })
  },

  // Archiver / désarchiver un voyage (pour soi seulement).
  async archive(planId: number, archived: boolean): Promise<void> {
    await axios.post(`${API_URL}/trip-plans/${planId}/archive`, { archived })
  },

  // Quitter un voyage (pas son créateur).
  async leave(planId: number): Promise<void> {
    await axios.post(`${API_URL}/trip-plans/${planId}/leave`)
  },

  async renameParticipant(planId: number, participantId: number, displayName: string): Promise<void> {
    await axios.patch(`${API_URL}/trip-plans/${planId}/participants/${participantId}`, { displayName })
  },

  async removeParticipant(planId: number, participantId: number): Promise<void> {
    await axios.delete(`${API_URL}/trip-plans/${planId}/participants/${participantId}`)
  },

  async linkParticipant(planId: number, participantId: number, username: string): Promise<void> {
    await axios.patch(`${API_URL}/trip-plans/${planId}/participants/${participantId}/link`, { username })
  }
}
