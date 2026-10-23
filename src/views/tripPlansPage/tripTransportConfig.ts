import type { ITripTransportType } from './interfaces/ITripPlan'
import { mdiAirplane, mdiBus, mdiCar, mdiFerry, mdiNoteText, mdiTrain } from '@mdi/js'

// Partagé entre TripNoteCard.vue (note libre éventuellement taguée transport) et TripTicketRow.vue
// (billet à part entière, day_date + horaires) — mêmes types/icônes, pas de raison de diverger.
export const TRANSPORT_OPTIONS = [
  { title: 'Avion', value: 'flight' as ITripTransportType },
  { title: 'Train', value: 'train' as ITripTransportType },
  { title: 'Bus', value: 'bus' as ITripTransportType },
  { title: 'Voiture', value: 'car' as ITripTransportType },
  { title: 'Bateau', value: 'boat' as ITripTransportType },
  { title: 'Autre', value: 'other' as ITripTransportType }
]

export const TRANSPORT_ICONS: Record<string, string> = {
  flight: mdiAirplane,
  train: mdiTrain,
  bus: mdiBus,
  car: mdiCar,
  boat: mdiFerry
}

export const getTransportIcon = (type?: string): string => TRANSPORT_ICONS[type ?? ''] ?? mdiNoteText
