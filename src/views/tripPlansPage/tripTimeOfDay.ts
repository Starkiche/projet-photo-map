import type { ITripTimeOfDay } from './interfaces/ITripPlan'
import { mdiCoffee, mdiSilverwareForkKnife, mdiWeatherNight, mdiWeatherSunny, mdiWeatherSunsetDown } from '@mdi/js'

export interface TimeOfDayOption {
  value: ITripTimeOfDay
  label: string
  icon: string
}

// 5 créneaux fixes (demande explicite), dans l'ordre chronologique d'une journée.
export const TIME_OF_DAY_OPTIONS: TimeOfDayOption[] = [
  { value: 'morning', label: 'Matin', icon: mdiCoffee },
  { value: 'noon', label: 'Midi', icon: mdiSilverwareForkKnife },
  { value: 'afternoon', label: 'Après-midi', icon: mdiWeatherSunny },
  { value: 'evening', label: 'Soir', icon: mdiWeatherSunsetDown },
  { value: 'night', label: 'Nuit', icon: mdiWeatherNight }
]

export const getTimeOfDayOption = (value?: ITripTimeOfDay): TimeOfDayOption | undefined =>
  TIME_OF_DAY_OPTIONS.find((o) => o.value === value)

// Moment de la journée d'une heure « HH:MM » : une adresse à 15:00 se range dans « Après-midi ».
// Bornes : matin 5h–12h, midi 12h–14h, après-midi 14h–18h, soir 18h–22h, nuit 22h–5h.
export const timeOfDayFromClock = (clock: string): ITripTimeOfDay => {
  const hour = Number(clock.split(':')[0])
  if (hour >= 5 && hour < 12) return 'morning'
  if (hour >= 12 && hour < 14) return 'noon'
  if (hour >= 14 && hour < 18) return 'afternoon'
  if (hour >= 18 && hour < 22) return 'evening'
  return 'night'
}

// « 15:00 – 17:30 », « 15:00 », ou « Jusqu'à 17:30 ».
export const formatClockRange = (start?: string, end?: string): string =>
  start && end ? `${start} – ${end}` : start ? start : end ? `Jusqu'à ${end}` : ''

// Heure de fin proposée : début + 1 h (au plus 23:55 ; rien si le début est déjà à 23:55 ou après).
export const clockPlusOneHour = (clock: string): string | null => {
  const [h = 0, m = 0] = clock.split(':').map(Number)
  const total = Math.min(h * 60 + m + 60, 23 * 60 + 55)
  if (total <= h * 60 + m) return null
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
}
