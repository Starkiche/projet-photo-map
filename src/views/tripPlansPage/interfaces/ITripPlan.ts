export interface ITripPlanSummary {
  id: number
  // Identifiant aléatoire des adresses des pages (/plans/<slug>).
  slug?: string
  title: string
  destination: string
  startDate?: string
  endDate?: string
  isOwner: boolean
  // Invité (compte) qui n'a pas encore accepté.
  invitePending?: boolean
  // Plan d'exemple donné à chaque compte (modifiable et supprimable comme un autre).
  isExample?: boolean
  // Archivé par soi (onglet « Archivés »).
  archived?: boolean
  // Modèle du plan d'exemple (badge « Modèle »).
  isTemplate?: boolean
  // Suppression permise (créateur ; modèle : admin seulement).
  canDelete?: boolean
  itemCount: number
  placeCount: number
  // Cartes de la liste : étapes (blocs, dans l'ordre) et participants du voyage.
  stops: { title: string; startDate?: string; endDate?: string }[]
  participants: { displayName: string; role: ITripParticipant['role']; username?: string; avatarUrl?: string }[]
}

export interface ITripParticipant {
  id: number
  userId?: number
  username?: string
  avatarUrl?: string
  displayName: string
  role: 'owner' | 'collaborator' | 'participant'
  hasAccount: boolean
  // Compte invité qui n'a pas encore accepté.
  invitePending?: boolean
}

// Prix par personne (chaque inscrit le paie) ou total (partagé entre les inscrits). Les inscrits
// (« J'y vais ») sont `payerParticipantIds`.
export type ITripPriceMode = 'per_person' | 'total'

export type ITripTimeOfDay = 'morning' | 'noon' | 'afternoon' | 'evening' | 'night'

export interface ITripPlace {
  id: number
  tripItemId: number
  position: number
  addressId?: number
  title: string
  // Absentes pour une adresse ajoutée à la main sans adresse trouvée (pas sur la carte).
  latitude?: number
  longitude?: number
  // Adresse saisie à la main.
  addressText?: string
  photoUrl?: string
  noteText?: string
  amount?: number
  currency: string
  payerParticipantIds?: number[]
  priceMode: ITripPriceMode
  // Billets joints (entrée d'un musée…), comme ceux d'un billet de transport.
  files: ITripTicketFile[]
  // Mêmes valeurs que ADRESSE_TYPE (adresseTypeConfig.ts) — hérité de l'adresse liée ou deviné
  // depuis la catégorie OSM (geocode.ts) pour un lieu ajouté à la volée.
  typeOfAdress: string[]
  // Découpage jour par jour d'un bloc (demande explicite) : jour ISO ("YYYY-MM-DD") et moment de la
  // journée auxquels ce lieu est rattaché — absents pour un lieu créé avant cette fonctionnalité ou
  // dans un bloc sans dates, regroupé dans un bucket "Non classé" côté UI (cf. tripDays.ts).
  dayDate?: string
  timeOfDay?: ITripTimeOfDay
  // Heures facultatives « HH:MM » (onglet Calendrier, export .ics).
  startTime?: string
  endTime?: string
}

export interface ITripTicketFile {
  id: number
  name: string
  type: string
  // Voyageur à qui appartient ce billet (sinon : pour le groupe).
  participantId?: number
}

// Hébergement d'une étape : nuits de `checkInDate` (incluse) à `checkOutDate` (exclue), dates ISO.
export interface ITripStay {
  id: number
  tripItemId: number
  title: string
  latitude?: number
  longitude?: number
  checkInDate: string
  checkOutDate: string
  checkInTime?: string
  checkOutTime?: string
  // Réservation (Airbnb, Booking…).
  link?: string
  noteText?: string
  amount?: number
  currency: string
  priceMode: ITripPriceMode
  // Qui dort là.
  payerParticipantIds?: number[]
  // Réservation jointe (PDF, photo).
  files: ITripTicketFile[]
}

// null : champ vidé (effacé côté serveur ; un champ absent n'est pas modifié).
type ITripStayEditable = Omit<ITripStay, 'id' | 'tripItemId' | 'payerParticipantIds' | 'files'>
export type ITripStayInput = { [K in keyof ITripStayEditable]?: ITripStayEditable[K] | null }

// Note d'une journée d'étape : à un moment, ou « À caler » (sans moment).
export interface ITripDayNote {
  id: number
  dayDate: string
  timeOfDay?: ITripTimeOfDay
  text: string
  // Place parmi les adresses et billets du jour (glisser-déposer, position commune).
  position: number
  // Horaire facultatif « HH:MM ».
  startTime?: string
  endTime?: string
  // Prix facultatif, partagé entre tous les participants (ou par personne).
  amount?: number
  currency: string
  priceMode: ITripPriceMode
}

// Champs d'une note à l'ajout / la modification (null : effacé).
export interface ITripDayNoteInput {
  text?: string
  timeOfDay?: ITripTimeOfDay | null
  dayDate?: string
  startTime?: string | null
  endTime?: string | null
  amount?: number | null
  currency?: string
  priceMode?: ITripPriceMode
}

export interface ITripTicket {
  id: number
  tripItemId: number
  // Sans jour : billet dans « À visiter » ; sinon placé à un moment de ce jour.
  dayDate?: string
  timeOfDay?: ITripTimeOfDay
  // Fichiers du billet (PDF ou image, un par voyageur), servis par GET …/tickets/:id/files/:fileId.
  files: ITripTicketFile[]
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
  priceMode: ITripPriceMode
  // Voiture : carburant estimé et péages (le prix est leur somme).
  fuelAmount?: number
  tollAmount?: number
  // Voiture de location : prix de la location (prix = location + carburant + péages).
  rentalAmount?: number
}

// « transfer » : trajet entre deux étapes, avec un billet complet (`tickets[0]`).
export type ITripItemType = 'block' | 'note' | 'transfer'
export type ITripTransportType = 'flight' | 'train' | 'bus' | 'car' | 'boat' | 'other'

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
  dayNotes: ITripDayNote[]
  stays: ITripStay[]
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
  slug?: string
  title: string
  destination: string
  startDate?: string
  endDate?: string
  isOwner: boolean
  canEdit: boolean
  // Invitation à accepter ou refuser (bandeau en haut du voyage).
  myInvitePending?: boolean
  isTemplate?: boolean
  canDelete?: boolean
  // Archivé par soi (bandeau « Voyage archivé »).
  archived?: boolean
  participants: ITripParticipant[]
  // Participant du compte connecté (« J'y vais »).
  meParticipantId?: number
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
  // Miniature de photoUrl, si elle est prête.
  photoThumb?: string
  typeOfAdress: string[]
  source: 'mine' | 'other'
}

// Devises proposées pour une dépense — liste volontairement courte (destinations les plus
// courantes), pas de conversion entre elles (cf. ITripBudgetByCurrency).
export const TRIP_CURRENCY_OPTIONS: string[] = ['EUR', 'USD', 'GBP', 'CHF', 'JPY', 'CAD']

// Vue de la page d'un voyage : itinéraire, carte ou calendrier.
export type ITripPlanView = 'itinerary' | 'map' | 'calendar'
