import type { ITripParticipant, ITripPriceMode } from './interfaces/ITripPlan'

// Prix d'une adresse / d'un billet (TripPlaceRow.vue, TripTicketRow.vue, carte du voyage) :
// « 15 € / pers. · 2 personnes · 30 € », « 90 € au total · 30 € / pers. ». Qui vient : affiché à
// part (TripParticipants.vue).

export const currencySymbol = (currency: string) => ({ EUR: '€', USD: '$', GBP: '£', JPY: '¥' })[currency] ?? currency

const money = (amount: number, currency: string) =>
  `${Math.round(amount * 100) / 100} ${currencySymbol(currency)}`.replace('.', ',')

export const formatTripPrice = (
  amount: number,
  currency: string,
  mode: ITripPriceMode,
  joinedIds: number[] | undefined,
  participants: ITripParticipant[]
): string => {
  const joined = participants.filter((p) => joinedIds?.includes(p.id)).length
  if (mode === 'per_person') {
    if (!joined) return `${money(amount, currency)} / pers.`
    return `${money(amount, currency)} / pers. · ${joined} personne${joined > 1 ? 's' : ''} · ${money(amount * joined, currency)}`
  }
  // Total : partagé entre les inscrits, ou tout le monde s'il n'y en a pas.
  const sharedBy = joined || participants.length
  return sharedBy > 1 ? `${money(amount, currency)} au total · ${money(amount / sharedBy, currency)} / pers.` : `${money(amount, currency)} au total`
}

// Étiquette courte (carte) : « 15 €/pers. » ou « 120 € ».
export const shortTripPrice = (amount: number, currency: string, mode: ITripPriceMode) =>
  `${money(amount, currency)}${mode === 'per_person' ? '/pers.' : ''}`
