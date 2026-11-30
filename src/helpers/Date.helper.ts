import { i18n } from '@/plugins/i18n'
import { format, parse } from 'date-fns'

export const dateFromArray = (date: number[]): string => {
  return `${date[0]}-${String(date[1]).padStart(2, '0')}-${String(date[2]).padStart(2, '0')}`
}

export const dateFormat = (currentDate: Date | number | string | number[], dateFormat = 'dd/MM/yyyy'): string => {
  let date = currentDate

  if (!date) return ''
  if (
    date instanceof Array &&
    typeof date[0] === 'number' &&
    typeof date[1] === 'number' &&
    typeof date[2] === 'number'
  ) {
    date = dateFromArray(date)
  }
  if (typeof date === 'string') {
    const formatString = date.length > 10 ? 'yyyy-MM-dd HH:mm:ss' : 'yyyy-MM-dd'
    date = parse(date, formatString, new Date())
  }

  return date instanceof Date && date.getTime() ? format(date, dateFormat) : String(currentDate)
}

export const formatDateToFR = (date: Date): string => {
  return new Intl.DateTimeFormat('fr').format(date)
}

export const parseStrDate = (date: string): Date => {
  const [day, month, year] = date.split('/').map(Number)
  if (
    typeof year !== 'number' ||
    isNaN(year) ||
    typeof month !== 'number' ||
    isNaN(month) ||
    month === undefined ||
    typeof day !== 'number' ||
    isNaN(day) ||
    day === undefined
  ) {
    throw new Error('Invalid date string format')
  }
  return new Date(year, month - 1, day)
}

export const parseStrEnDate = (date: string): Date => {
  const [year, month, day] = date.split('-').map(Number)
  if (
    typeof year !== 'number' ||
    isNaN(year) ||
    typeof month !== 'number' ||
    isNaN(month) ||
    month === undefined ||
    typeof day !== 'number' ||
    isNaN(day) ||
    day === undefined
  ) {
    throw new Error('Invalid date string format')
  }
  return new Date(year, month - 1, day)
}

export const toDateYYYYMMDD = (_date: string): string => {
  if (!_date) {
    return ''
  }
  const date = new Date(_date)
  const year = date.getFullYear()
  const month = ('0' + (date.getMonth() + 1)).slice(-2)
  const day = ('0' + date.getDate()).slice(-2)
  return `${year}-${month}-${day}`
}

export const getFormattedDateListGroup = (dateStr: string): string => {
  const date = new Date(dateStr).setHours(0, 0, 0, 0)
  const today = new Date().setHours(0, 0, 0, 0)
  const yesterday = new Date(today).setDate(new Date().getDate() - 1)

  if (date === today) {
    return i18n.global.t('base.list.title.today')
  } else if (date === yesterday) {
    return i18n.global.t('base.list.title.yesterday')
  } else {
    return new Date(date).toLocaleDateString('fr-FR', {
      year: 'numeric',
      month: 'long',
      day: '2-digit'
    })
  }
}

export const toDateMMMYYYY = (_date: string): string => {
  const date = new Date(_date).setHours(0, 0, 0, 0)
  const today = new Date().setHours(0, 0, 0, 0)
  const yesterday = new Date(today).setDate(new Date().getDate() - 1)

  if (date === today) {
    return i18n.global.t('base.list.title.today')
  } else if (date === yesterday) {
    return i18n.global.t('base.list.title.yesterday')
  } else {
    return new Date(date).toLocaleDateString('fr-FR', {
      year: 'numeric',
      month: 'long'
    })
  }
}

export const convertDateStringToFr = (date: string): string => {
  return new Date(date).toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  })
}

// Les photos existantes ont pu être enregistrées avec plusieurs formats de date au fil du temps
// (YYYY-MM-DD, DD-MM-YYYY, DD/MM/YYYY) — ce parseur tolère les trois pour l'affichage. Le format
// imposé pour toute nouvelle saisie (cf. BaseInputDate dans ModalEditPhoto.vue) est YYYY-MM-DD.
export const parsePhotoDateFlexible = (dateStr?: string): Date | undefined => {
  if (!dateStr) return undefined
  let day: number, month: number, year: number
  if (dateStr.includes('-')) {
    const parts = dateStr.split('-')
    if (parts.length !== 3) return undefined
    if (parts[2] && parts[2].length === 4) {
      // Format JJ-MM-YYYY
      day = parseInt(parts[0] ?? '', 10)
      month = parseInt(parts[1] ?? '', 10) - 1
      year = parseInt(parts[2] ?? '', 10)
    } else {
      // Format YYYY-MM-DD
      year = parseInt(parts[0] ?? '', 10)
      month = parseInt(parts[1] ?? '', 10) - 1
      day = parseInt(parts[2] ?? '', 10)
    }
  } else if (dateStr.includes('/')) {
    // Format DD/MM/YYYY
    const [dayStr, monthStr, yearStr] = dateStr.split('/')
    day = parseInt(dayStr ?? '', 10)
    month = parseInt(monthStr ?? '', 10) - 1
    year = parseInt(yearStr ?? '', 10)
  } else {
    return undefined
  }
  const date = new Date(year, month, day)
  return isNaN(date.getTime()) ? undefined : date
}

export const formatPhotoDate = (dateStr?: string): string => {
  const date = parsePhotoDateFlexible(dateStr)
  if (!date) return dateStr ? 'date invalide' : ''

  const months = [
    'janvier',
    'février',
    'mars',
    'avril',
    'mai',
    'juin',
    'juillet',
    'août',
    'septembre',
    'octobre',
    'novembre',
    'décembre'
  ]
  const day = date.getDate()
  const dayLabel = day === 1 ? '1er' : day.toString()
  const monthLabel = months[date.getMonth()]
  return `${dayLabel} ${monthLabel} ${date.getFullYear()}`
}

// Période courte d'un album, au mois près (tuiles de la liste « Mes albums » sur téléphone) :
// « mars 2026 », « mars – avr. 2026 », « déc. 2025 – janv. 2026 ». Une seule date : son mois.
const SHORT_MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.']
export const formatShortPeriod = (startStr?: string, endStr?: string): string => {
  const start = parsePhotoDateFlexible(startStr)
  const end = parsePhotoDateFlexible(endStr)
  const first = start ?? end
  const last = end ?? start
  if (!first || !last) return ''
  const month = (d: Date) => SHORT_MONTHS[d.getMonth()]
  if (first.getFullYear() !== last.getFullYear()) {
    return `${month(first)} ${first.getFullYear()} – ${month(last)} ${last.getFullYear()}`
  }
  if (first.getMonth() !== last.getMonth()) return `${month(first)} – ${month(last)} ${last.getFullYear()}`
  return `${month(first)} ${last.getFullYear()}`
}

// Ancienneté courte d'un moment passé : « aujourd'hui », « hier », « il y a 3 jours », « il y a 2
// semaines », « il y a 4 mois », « il y a 2 ans » (section « Dernièrement » du profil).
export const formatTimeAgo = (date: Date | string, now: Date = new Date()): string => {
  const then = typeof date === 'string' ? new Date(date) : date
  const days = Math.floor((now.getTime() - then.getTime()) / 86_400_000)
  if (days <= 0) return "aujourd'hui"
  if (days === 1) return 'hier'
  if (days < 7) return `il y a ${days} jours`
  if (days < 30) {
    const weeks = Math.floor(days / 7)
    return `il y a ${weeks} semaine${weeks > 1 ? 's' : ''}`
  }
  if (days < 365) return `il y a ${Math.floor(days / 30)} mois`
  const years = Math.floor(days / 365)
  return `il y a ${years} an${years > 1 ? 's' : ''}`
}
