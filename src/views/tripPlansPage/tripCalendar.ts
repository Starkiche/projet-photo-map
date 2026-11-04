import type { ITripPlace, ITripPlanDetail, ITripTimeOfDay } from './interfaces/ITripPlan'
import { getAdresseTypeConfig } from '@/views/adressesPage/adresseTypeConfig'
import type { IAdresseType } from '@/views/adressesPage/interfaces/IAdresseType'
import { dateToISO, getDaysBetween, parseDashDate } from './tripDays'
import { TRANSPORT_OPTIONS, getTransportIcon } from './tripTransportConfig'
import { mdiBedOutline, mdiNoteTextOutline } from '@mdi/js'
import { PALETTE } from '@/assets/styles/palette'

// Onglet « Calendrier » d'un voyage et export .ics : tout ce qui a un jour (adresses, billets et
// trajets, hébergements), à son heure quand elle est connue, sinon « sans heure » (rangé par moment).

export type ICalendarEventKind = 'place' | 'ticket' | 'stay' | 'note'

export interface ICalendarEvent {
  key: string
  kind: ICalendarEventKind
  id: number
  itemId: number
  // Jour ISO « YYYY-MM-DD ».
  dayDate: string
  // « HH:MM » ; `end` peut valoir « 24:00 » (trajet qui arrive le lendemain).
  start?: string
  end?: string
  // Trajet de nuit : heure d'arrivée le lendemain (export .ics).
  nextDayEnd?: string
  timeOfDay?: ITripTimeOfDay
  title: string
  subtitle?: string
  icon: string
  color: string
  location?: string
  latitude?: number
  longitude?: number
  note?: string
  place?: ITripPlace
}

// Étape (ville / lieu) : bandeau sur les jours qu'elle couvre.
export interface ICalendarStage {
  itemId: number
  title: string
  days: string[]
  colorIndex: number
}

// Hébergement : nuits de l'arrivée (incluse) au départ (exclu).
export interface ICalendarStay {
  id: number
  itemId: number
  title: string
  checkInDate: string
  checkOutDate: string
  checkInTime?: string
  checkOutTime?: string
  location?: string
  latitude?: number
  longitude?: number
  note?: string
}

export interface ITripCalendar {
  days: string[]
  stages: ICalendarStage[]
  events: ICalendarEvent[]
  stays: ICalendarStay[]
}

const TICKET_COLOR = PALETTE.pmBlue
const STAY_COLOR = PALETTE.pmPlum

// Adresse ou note rangée à un moment de la journée mais sans horaire : créneau d'une heure affiché par
// défaut dans le calendrier et l'export .ics (rien n'est enregistré ; un horaire saisi l'emporte).
export const DEFAULT_PLACE_SLOTS: Record<ITripTimeOfDay, { start: string; end: string }> = {
  morning: { start: '09:00', end: '10:00' },
  noon: { start: '12:00', end: '13:00' },
  afternoon: { start: '14:00', end: '15:00' },
  evening: { start: '19:00', end: '20:00' },
  night: { start: '22:00', end: '23:00' }
}
const NOTE_COLOR = PALETTE.pmOchre
const typeColor = (hex: string) => (hex === PALETTE.pmBlack ? PALETTE.pmSlate : hex)

const transportLabel = (type?: string) => TRANSPORT_OPTIONS.find((o) => o.value === type)?.title ?? 'Trajet'

export const buildTripCalendar = (plan: ITripPlanDetail): ITripCalendar => {
  const events: ICalendarEvent[] = []
  const stages: ICalendarStage[] = []
  const stays: ICalendarStay[] = []

  plan.items.forEach((item) => {
    if (item.type === 'block') {
      const days = getDaysBetween(item.startDate, item.endDate ?? item.startDate)
      if (days.length) stages.push({ itemId: item.id, title: item.title?.trim() || 'Étape', days, colorIndex: stages.length })
    }

    item.places.forEach((place) => {
      if (!place.dayDate) return
      const type = getAdresseTypeConfig(place.typeOfAdress[0] as IAdresseType | undefined)
      // Rangée à un moment sans horaire : affichée sur son créneau par défaut (non enregistré).
      const slot = !place.startTime && !place.endTime && place.timeOfDay ? DEFAULT_PLACE_SLOTS[place.timeOfDay] : undefined
      events.push({
        key: `place-${place.id}`,
        kind: 'place',
        id: place.id,
        itemId: item.id,
        dayDate: place.dayDate,
        start: place.startTime ?? slot?.start,
        end: place.endTime ?? slot?.end,
        timeOfDay: place.timeOfDay,
        title: place.title,
        subtitle: place.addressText,
        icon: type.icon,
        color: typeColor(type.hexColor),
        location: place.addressText ?? place.title,
        latitude: place.latitude,
        longitude: place.longitude,
        note: place.noteText,
        place
      })
    })

    item.tickets.forEach((ticket) => {
      if (!ticket.dayDate) return
      const route = [ticket.departurePlace, ticket.arrivalPlace].filter(Boolean).join(' → ')
      const overnight = !!(ticket.departureTime && ticket.arrivalTime && ticket.arrivalTime <= ticket.departureTime)
      events.push({
        key: `ticket-${ticket.id}`,
        kind: 'ticket',
        id: ticket.id,
        itemId: item.id,
        dayDate: ticket.dayDate,
        start: ticket.departureTime,
        end: overnight ? '24:00' : ticket.arrivalTime,
        nextDayEnd: overnight ? ticket.arrivalTime : undefined,
        timeOfDay: ticket.timeOfDay,
        title: route ? `${transportLabel(ticket.transportType)} · ${route}` : transportLabel(ticket.transportType),
        subtitle: overnight ? `Arrivée le lendemain à ${ticket.arrivalTime}` : undefined,
        icon: getTransportIcon(ticket.transportType),
        color: TICKET_COLOR,
        location: ticket.departurePlace,
        note: ticket.noteText
      })
    })

    item.dayNotes.forEach((note) => {
      const [firstLine = '', ...rest] = note.text.split('\n')
      const slot = !note.startTime && !note.endTime && note.timeOfDay ? DEFAULT_PLACE_SLOTS[note.timeOfDay] : undefined
      const price = note.amount ? `${note.amount} ${note.currency}${note.priceMode === 'per_person' ? ' / pers.' : ''}` : undefined
      events.push({
        key: `note-${note.id}`,
        kind: 'note',
        id: note.id,
        itemId: item.id,
        dayDate: note.dayDate,
        start: note.startTime ?? slot?.start,
        end: note.endTime ?? slot?.end,
        timeOfDay: note.timeOfDay,
        title: firstLine,
        subtitle: price,
        icon: mdiNoteTextOutline,
        color: NOTE_COLOR,
        note: rest.join('\n').trim() || undefined
      })
    })

    item.stays.forEach((stay) => {
      stays.push({
        id: stay.id,
        itemId: item.id,
        title: stay.title,
        checkInDate: stay.checkInDate,
        checkOutDate: stay.checkOutDate,
        checkInTime: stay.checkInTime,
        checkOutTime: stay.checkOutTime,
        location: stay.title,
        latitude: stay.latitude,
        longitude: stay.longitude,
        note: stay.noteText
      })
      // Arrivée et départ : dans la journée, à leur heure si elle est connue.
      events.push({
        key: `stay-in-${stay.id}`,
        kind: 'stay',
        id: stay.id,
        itemId: item.id,
        dayDate: stay.checkInDate,
        start: stay.checkInTime,
        title: `Arrivée · ${stay.title}`,
        icon: mdiBedOutline,
        color: STAY_COLOR
      })
      events.push({
        key: `stay-out-${stay.id}`,
        kind: 'stay',
        id: stay.id,
        itemId: item.id,
        dayDate: stay.checkOutDate,
        start: stay.checkOutTime,
        title: `Départ · ${stay.title}`,
        icon: mdiBedOutline,
        color: STAY_COLOR
      })
    })
  })

  // Jours affichés : ceux du voyage s'il a ses deux dates, sinon de la première à la dernière date
  // connue (étapes et événements).
  let days = getDaysBetween(plan.startDate, plan.endDate)
  const known = [...stages.flatMap((s) => s.days), ...events.map((e) => e.dayDate)].sort()
  if (known.length) {
    const first = known[0]!
    const last = known[known.length - 1]!
    if (!days.length || first < days[0]! || last > days[days.length - 1]!) {
      const from = days.length && days[0]! < first ? days[0]! : first
      const to = days.length && days[days.length - 1]! > last ? days[days.length - 1]! : last
      days = getDaysBetween(isoToDash(from), isoToDash(to))
    }
  }

  return { days, stages, events, stays }
}

const isoToDash = (iso: string) => {
  const [y, m, d] = iso.split('-')
  return `${d}/${m}/${y}`
}

// ─── Placement dans la grille horaire ───────────────────────────────────────────────────────────

export const clockToMinutes = (clock: string): number => {
  const [h = 0, m = 0] = clock.split(':').map(Number)
  return h * 60 + m
}

// Durée affichée d'un événement à une seule heure (début seul, ou fin seule).
const DEFAULT_DURATION = 60
// Arrivée / départ d'un hébergement : 30 min.
const STAY_DURATION = 30

// Début et fin en minutes, ou null pour un événement sans heure.
export const eventSpan = (event: ICalendarEvent): { from: number; to: number } | null => {
  if (!event.start && !event.end) return null
  const from = event.start ? clockToMinutes(event.start) : Math.max(0, clockToMinutes(event.end!) - DEFAULT_DURATION)
  const rawTo = event.end ? clockToMinutes(event.end) : from + (event.kind === 'stay' ? STAY_DURATION : DEFAULT_DURATION)
  return { from, to: Math.min(24 * 60, Math.max(rawTo, from + 30)) }
}

// Événements d'un jour qui se chevauchent : côte à côte (colonne et nombre de colonnes du groupe).
export interface IPlacedEvent {
  event: ICalendarEvent
  from: number
  to: number
  lane: number
  lanes: number
}

export const layoutDay = (events: ICalendarEvent[]): IPlacedEvent[] => {
  const timed = events
    .map((event) => ({ event, span: eventSpan(event) }))
    .filter((e): e is { event: ICalendarEvent; span: { from: number; to: number } } => !!e.span)
    .sort((a, b) => a.span.from - b.span.from || b.span.to - a.span.to)

  const placed: IPlacedEvent[] = []
  let group: IPlacedEvent[] = []
  let groupEnd = -1
  const closeGroup = () => {
    const lanes = Math.max(1, ...group.map((p) => p.lane + 1))
    group.forEach((p) => (p.lanes = lanes))
    group = []
  }
  for (const { event, span } of timed) {
    if (group.length && span.from >= groupEnd) closeGroup()
    const used = new Set(group.filter((p) => p.to > span.from).map((p) => p.lane))
    let lane = 0
    while (used.has(lane)) lane++
    const entry = { event, from: span.from, to: span.to, lane, lanes: 1 }
    group.push(entry)
    placed.push(entry)
    groupEnd = Math.max(groupEnd, span.to)
  }
  if (group.length) closeGroup()
  return placed
}

// ─── Export .ics (Google Agenda, Apple Calendrier, Outlook) ──────────────────────────────────────
// Heures « flottantes » (sans fuseau) : 15:00 reste 15:00 à l'heure locale du voyage.

const icsEscape = (value: string) => value.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1')

// Lignes de 75 octets au plus (RFC 5545), suites précédées d'une espace.
const foldLine = (line: string): string => {
  const encoder = new TextEncoder()
  const parts: string[] = []
  let current = ''
  let bytes = 0
  for (const char of line) {
    const size = encoder.encode(char).length
    if (bytes + size > (parts.length ? 74 : 75)) {
      parts.push(current)
      current = ''
      bytes = 0
    }
    current += char
    bytes += size
  }
  parts.push(current)
  return parts.join('\r\n ')
}

const icsDate = (iso: string) => iso.replace(/-/g, '')
const icsDateTime = (iso: string, clock: string) => `${icsDate(iso)}T${clock.replace(':', '')}00`
const nextDayISO = (iso: string) => {
  const date = parseDashDate(isoToDash(iso))!
  date.setDate(date.getDate() + 1)
  return dateToISO(date)
}
const addMinutes = (iso: string, clock: string, minutes: number): { day: string; clock: string } => {
  const total = clockToMinutes(clock) + minutes
  const day = total >= 24 * 60 ? nextDayISO(iso) : iso
  const inDay = total % (24 * 60)
  return { day, clock: `${String(Math.floor(inDay / 60)).padStart(2, '0')}:${String(inDay % 60).padStart(2, '0')}` }
}

const MOMENT_LABEL: Record<ITripTimeOfDay, string> = { morning: 'Matin', noon: 'Midi', afternoon: 'Après-midi', evening: 'Soir', night: 'Nuit' }

export const buildTripIcs = (plan: ITripPlanDetail, now = new Date()): string => {
  const calendar = buildTripCalendar(plan)
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '')
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//PhotoMap//Plans de voyage//FR',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${icsEscape(plan.title)}`
  ]
  const addEvent = (uid: string, fields: string[]) => {
    lines.push('BEGIN:VEVENT', `UID:${uid}@photomap.fr`, `DTSTAMP:${stamp}`, ...fields, 'END:VEVENT')
  }
  const optional = (location?: string, latitude?: number, longitude?: number, note?: string) => [
    ...(location ? [`LOCATION:${icsEscape(location)}`] : []),
    ...(latitude !== undefined && longitude !== undefined ? [`GEO:${latitude};${longitude}`] : []),
    ...(note ? [`DESCRIPTION:${icsEscape(note)}`] : [])
  ]

  // Étapes : journées entières.
  calendar.stages.forEach((stage) => {
    addEvent(`trip-${plan.id}-stage-${stage.itemId}`, [
      `DTSTART;VALUE=DATE:${icsDate(stage.days[0]!)}`,
      `DTEND;VALUE=DATE:${icsDate(nextDayISO(stage.days[stage.days.length - 1]!))}`,
      `SUMMARY:${icsEscape(`${plan.title} · ${stage.title}`)}`,
      'TRANSP:TRANSPARENT'
    ])
  })

  // Hébergements : de la nuit d'arrivée au matin du départ (journées entières).
  calendar.stays.forEach((stay) => {
    const times = [stay.checkInTime && `Arrivée à ${stay.checkInTime}`, stay.checkOutTime && `départ à ${stay.checkOutTime}`].filter(Boolean).join(', ')
    addEvent(`trip-${plan.id}-stay-${stay.id}`, [
      `DTSTART;VALUE=DATE:${icsDate(stay.checkInDate)}`,
      `DTEND;VALUE=DATE:${icsDate(stay.checkOutDate)}`,
      `SUMMARY:${icsEscape(`Hébergement · ${stay.title}`)}`,
      'TRANSP:TRANSPARENT',
      ...optional(stay.location, stay.latitude, stay.longitude, [times, stay.note].filter(Boolean).join('\n') || undefined)
    ])
  })

  // Adresses et trajets : à leur heure, sinon journée entière (avec le moment devant le nom).
  calendar.events
    .filter((e) => e.kind !== 'stay')
    .forEach((event) => {
      const uid = `trip-${plan.id}-${event.key}`
      const extra = optional(event.location, event.latitude, event.longitude, [event.subtitle, event.note].filter(Boolean).join('\n') || undefined)
      const span = eventSpan(event)
      if (!span) {
        const moment = event.timeOfDay ? `${MOMENT_LABEL[event.timeOfDay]} · ` : ''
        addEvent(uid, [
          `DTSTART;VALUE=DATE:${icsDate(event.dayDate)}`,
          `DTEND;VALUE=DATE:${icsDate(nextDayISO(event.dayDate))}`,
          `SUMMARY:${icsEscape(moment + event.title)}`,
          'TRANSP:TRANSPARENT',
          ...extra
        ])
        return
      }
      const startClock = `${String(Math.floor(span.from / 60)).padStart(2, '0')}:${String(span.from % 60).padStart(2, '0')}`
      const end =
        event.nextDayEnd
          ? { day: nextDayISO(event.dayDate), clock: event.nextDayEnd }
          : addMinutes(event.dayDate, startClock, span.to - span.from)
      addEvent(uid, [
        `DTSTART:${icsDateTime(event.dayDate, startClock)}`,
        `DTEND:${icsDateTime(end.day, end.clock)}`,
        `SUMMARY:${icsEscape(event.title)}`,
        ...extra
      ])
    })

  lines.push('END:VCALENDAR')
  return lines.map(foldLine).join('\r\n') + '\r\n'
}

// Télécharge le fichier .ics (sur téléphone, il s'ouvre dans l'agenda).
export const downloadTripIcs = (plan: ITripPlanDetail) => {
  const blob = new Blob([buildTripIcs(plan)], { type: 'text/calendar;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  const name = plan.title.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'voyage'
  link.href = url
  link.download = `${name}.ics`
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
