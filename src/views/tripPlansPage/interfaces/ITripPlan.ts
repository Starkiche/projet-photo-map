export interface ITripPlanSummary {
  id: number
  title: string
  destination: string
  startDate?: string
  endDate?: string
  isOwner: boolean
  itemCount: number
  placeCount: number
}

export interface ITripParticipant {
  id: number
  userId?: number
  username?: string
  avatarUrl?: string
  displayName: string
  role: 'owner' | 'collaborator' | 'participant'
  hasAccount: boolean
}

export type ITripTimeOfDay = 'morning' | 'noon' | 'afternoon' | 'evening' | 'night'

export interface ITripPlace {
  id: number
  tripItemId: number
  position: number
  addressId?: number
  title: string
  latitude: number
  longitude: number
  photoUrl?: string
  noteText?: string
  amount?: number
  currency: string
  payerParticipantIds?: number[]
  // Mêmes valeurs que ADRESSE_TYPE (adresseTypeConfig.ts) — hérité de l'adresse liée ou deviné
  // depuis la catégorie OSM (geocode.ts) pour un lieu ajouté à la volée.
  typeOfAdress: string[]
  // Découpage jour par jour d'un bloc (demande explicite) : jour ISO ("YYYY-MM-DD") et moment de la
  // journée auxquels ce lieu est rattaché — absents pour un lieu créé avant cette fonctionnalité ou
  // dans un bloc sans dates, regroupé dans un bucket "Non classé" côté UI (cf. tripDays.ts).
  dayDate?: string
  timeOfDay?: ITripTimeOfDay
}

export interface ITripTicket {
  id: number
  tripItemId: number
  dayDate: string
  position: number
  transportType: ITripTransportType
  departurePlace?: string
  arrivalPlace?: string
  departureTime?: string
  arrivalTime?: string
  noteText?: string
  amount?: number
  currency: string
  payerParticipantIds?: number[]
}

export type ITripItemType = 'block' | 'note'
export type ITripTransportType = 'flight' | 'train' | 'car' | 'boat' | 'other'

export interface ITripItem {
  id: number
  type: ITripItemType
  position: number
  title?: string
  startDate?: string
  endDate?: string
  noteText?: string
  transportType?: ITripTransportType
  latitude?: number
  longitude?: number
  amount?: number
  currency: string
  payerParticipantIds?: number[]
  places: ITripPlace[]
  tickets: ITripTicket[]
}

export interface ITripBudgetLine {
  participantId: number
  displayName: string
  amount: number
}

// Groupé par devise (pas de taux de change) : une dépense en USD et une en EUR ne sont jamais
// additionnées ensemble, chacune a son propre total + sa propre répartition par participant.
export interface ITripBudgetByCurrency {
  currency: string
  total: number
  byParticipant: ITripBudgetLine[]
}

export interface ITripBudget {
  byCurrency: ITripBudgetByCurrency[]
}

export interface ITripPlanDetail {
  id: number
  title: string
  destination: string
  startDate?: string
  endDate?: string
  isOwner: boolean
  canEdit: boolean
  participants: ITripParticipant[]
  items: ITripItem[]
  budget: ITripBudget
}

export interface ITripRecommendedPlace {
  addressId: number
  title: string
  locationName: string
  city?: string
  country: string
  latitude: number
  longitude: number
  photoUrl?: string
  typeOfAdress: string[]
  source: 'mine' | 'other'
}

// Devises proposées pour une dépense — liste volontairement courte (destinations les plus
// courantes), pas de conversion entre elles (cf. ITripBudgetByCurrency).
export const TRIP_CURRENCY_OPTIONS: string[] = ['EUR', 'USD', 'GBP', 'CHF', 'JPY', 'CAD']
