import { describe, expect, it } from 'vitest'
import type { ITripPlanDetail, ITripPlace, ITripTicket } from './interfaces/ITripPlan'
import { buildTripCalendar, buildTripIcs, layoutDay } from './tripCalendar'
import { clockPlusOneHour, timeOfDayFromClock } from './tripTimeOfDay'

const place = (id: number, extra: Partial<ITripPlace>): ITripPlace => ({
  id,
  tripItemId: 1,
  position: id,
  title: `Lieu ${id}`,
  currency: 'EUR',
  priceMode: 'total',
  files: [],
  typeOfAdress: [],
  ...extra
})

const ticket = (id: number, extra: Partial<ITripTicket>): ITripTicket => ({
  id,
  tripItemId: 1,
  position: 0,
  files: [],
  transportType: 'train',
  currency: 'EUR',
  priceMode: 'total',
  ...extra
})

const plan = (places: ITripPlace[], tickets: ITripTicket[] = []): ITripPlanDetail =>
  ({
    id: 3,
    title: 'Road trip, Italie',
    destination: 'Italie',
    startDate: '07/07/2027',
    endDate: '08/07/2027',
    isOwner: true,
    canEdit: true,
    participants: [],
    items: [
      { id: 1, type: 'block', position: 0, title: 'Turin', startDate: '07/07/2027', endDate: '08/07/2027', currency: 'EUR', places, tickets, dayNotes: [], stays: [] }
    ]
  }) as unknown as ITripPlanDetail

describe('tripCalendar', () => {
  it("range une heure dans le bon moment de la journée", () => {
    expect(['04:30', '09:00', '12:15', '15:00', '19:45', '23:00'].map(timeOfDayFromClock)).toEqual([
      'night',
      'morning',
      'noon',
      'afternoon',
      'evening',
      'night'
    ])
  })

  it('heure de fin proposée : début + 1 h, au plus 23:55', () => {
    expect(['09:30', '22:40', '23:10', '23:55'].map(clockPlusOneHour)).toEqual(['10:30', '23:40', '23:55', null])
  })

  it('à un moment sans horaire : créneau d’une heure par défaut (adresses et notes), horaire saisi prioritaire', () => {
    const p = plan([
      place(1, { dayDate: '2027-07-07', timeOfDay: 'morning' }),
      place(2, { dayDate: '2027-07-07', timeOfDay: 'noon' }),
      place(3, { dayDate: '2027-07-07', timeOfDay: 'afternoon' }),
      place(4, { dayDate: '2027-07-07', timeOfDay: 'evening' }),
      place(5, { dayDate: '2027-07-07', timeOfDay: 'morning', startTime: '10:30' }),
      place(6, { dayDate: '2027-07-07' })
    ])
    p.items[0]!.dayNotes = [
      { id: 7, dayDate: '2027-07-07', timeOfDay: 'evening', text: 'Apéro', position: 9, currency: 'EUR', priceMode: 'total' },
      { id: 8, dayDate: '2027-07-07', text: 'À caler', position: 10, currency: 'EUR', priceMode: 'total' }
    ]
    expect(buildTripCalendar(p).events.map((e) => [e.kind, e.id, e.start, e.end])).toEqual([
      ['place', 1, '09:00', '10:00'],
      ['place', 2, '12:00', '13:00'],
      ['place', 3, '14:00', '15:00'],
      ['place', 4, '19:00', '20:00'],
      ['place', 5, '10:30', undefined],
      ['place', 6, undefined, undefined],
      ['note', 7, '19:00', '20:00'],
      ['note', 8, undefined, undefined]
    ])
  })

  it('jours du voyage, et événements qui se chevauchent côte à côte', () => {
    const calendar = buildTripCalendar(
      plan([
        place(1, { dayDate: '2027-07-07', startTime: '10:00', endTime: '12:00' }),
        place(2, { dayDate: '2027-07-07', startTime: '11:00' }),
        place(3, { dayDate: '2027-07-07', startTime: '14:00' }),
        place(4, { dayDate: '2027-07-07', timeOfDay: 'evening' })
      ])
    )
    expect(calendar.days).toEqual(['2027-07-07', '2027-07-08'])
    const placed = layoutDay(calendar.events)
    expect(placed.map((p) => [p.event.id, p.lane, p.lanes])).toEqual([
      [1, 0, 2],
      [2, 1, 2],
      [3, 0, 1],
      [4, 0, 1]
    ])
  })

  it('.ics : adresse à son heure, créneau par défaut sans horaire, trajet de nuit jusqu’au lendemain', () => {
    const ics = buildTripIcs(
      plan(
        [place(1, { dayDate: '2027-07-07', startTime: '15:00', endTime: '17:30', addressText: 'Via Roma 1, Torino' }), place(2, { dayDate: '2027-07-08', timeOfDay: 'morning' })],
        [ticket(9, { dayDate: '2027-07-08', departureTime: '22:10', arrivalTime: '06:40', departurePlace: 'Turin', arrivalPlace: 'Rome' })]
      ),
      new Date('2026-11-04T10:00:00Z')
    )
    expect(ics).toContain('X-WR-CALNAME:Road trip\\, Italie')
    expect(ics).toContain('DTSTART:20270707T150000\r\nDTEND:20270707T173000\r\nSUMMARY:Lieu 1')
    expect(ics).toContain('LOCATION:Via Roma 1\\, Torino')
    // Au matin sans horaire : créneau par défaut 09:00–10:00.
    expect(ics).toContain('DTSTART:20270708T090000\r\nDTEND:20270708T100000\r\nSUMMARY:Lieu 2')
    expect(ics).toContain('DTSTART:20270708T221000\r\nDTEND:20270709T064000\r\nSUMMARY:Train · Turin → Rome')
    expect(ics.split('\r\n').every((line) => new TextEncoder().encode(line).length <= 75)).toBe(true)
  })
})
