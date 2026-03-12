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

export const formatPhotoDate = (dateStr?: string): string => {
  if (!dateStr) {
    return ''
  }
  let day: number, month: number, year: number
  if (dateStr.includes('-')) {
    const parts = dateStr.split('-')
    if (parts.length === 3) {
      // Format JJ-MM-YYYY
      if (parts[2] && parts[2].length === 4) {
        day = parseInt(parts[0] ?? '', 10)
        month = parseInt(parts[1] ?? '', 10) - 1
        year = parseInt(parts[2] ?? '', 10)
      } else {
        // Format YYYY-MM-DD
        year = parseInt(parts[0] ?? '', 10)
        month = parseInt(parts[1] ?? '', 10) - 1
        day = parseInt(parts[2] ?? '', 10)
      }
    } else {
      return 'date invalide'
    }
  } else if (dateStr.includes('/')) {
    // Format DD/MM/YYYY
    const [dayStr, monthStr, yearStr] = dateStr.split('/')
    day = parseInt(dayStr ?? '', 10)
    month = parseInt(monthStr ?? '', 10) - 1
    year = parseInt(yearStr ?? '', 10)
  } else {
    return 'date invalide'
  }
  const date = new Date(year, month, day)
  if (isNaN(date.getTime())) return 'date invalide'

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
  const dayLabel = day === 1 ? '1er' : day.toString()
  const monthLabel = months[date.getMonth()]
  return `${dayLabel} ${monthLabel} ${year}`
}
