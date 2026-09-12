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
