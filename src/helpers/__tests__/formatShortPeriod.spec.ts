import { formatShortPeriod } from '@/helpers/Date.helper'
import { describe, expect, it } from 'vitest'

describe('formatShortPeriod', () => {
  it('même mois : le mois et l’année', () => {
    expect(formatShortPeriod('12-03-2026', '18-03-2026')).toBe('mars 2026')
  })
  it('deux mois de la même année', () => {
    expect(formatShortPeriod('28-03-2026', '03-04-2026')).toBe('mars – avr. 2026')
  })
  it('à cheval sur deux années', () => {
    expect(formatShortPeriod('28-12-2025', '03-01-2026')).toBe('déc. 2025 – janv. 2026')
  })
  it('une seule date, ou aucune', () => {
    expect(formatShortPeriod('', '2026-07-14')).toBe('juil. 2026')
    expect(formatShortPeriod('', '')).toBe('')
  })
})
