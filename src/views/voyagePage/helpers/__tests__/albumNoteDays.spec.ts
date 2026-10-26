import { describe, expect, it } from 'vitest'
import { albumDayCount, noteDayNumbers, photoDateKey } from '../albumNoteDays'

describe('albumNoteDays', () => {
  it('compte les jours de l’album', () => {
    expect(albumDayCount('01-09-2026', '07-09-2026')).toBe(7)
    expect(albumDayCount(undefined, undefined)).toBe(1)
  })

  it('album d’un mois au plus : tous les jours', () => {
    expect(noteDayNumbers('01-09-2026', '05-09-2026', [])).toEqual([1, 2, 3, 4, 5])
    expect(noteDayNumbers('01-09-2026', '01-10-2026', [])).toHaveLength(31)
  })

  it('album plus long : seulement les jours avec des photos (et ceux qui ont déjà une note)', () => {
    const photos = [{ date: '03/01/2024' }, { date: '03/01/2024' }, { date: '2025-06-15' }]
    // 01-01-2024 → 31-12-2026
    expect(noteDayNumbers('01-01-2024', '31-12-2026', photos)).toEqual([3, 532])
    expect(noteDayNumbers('01-01-2024', '31-12-2026', photos, [10])).toEqual([3, 10, 532])
  })

  it('lit les dates de photo JJ/MM/AAAA et ISO', () => {
    expect(photoDateKey('3/1/2024')).toBe('2024-01-03')
    expect(photoDateKey('2025-06-15')).toBe('2025-06-15')
  })
})
