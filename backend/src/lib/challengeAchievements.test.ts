import { describe, expect, it, vi } from 'vitest'

vi.mock('../db.js', () => ({ default: { query: vi.fn() } }))

const { longestStreak } = await import('./challengeAchievements.js')

describe('Défi — série de jours consécutifs', () => {
  it('compte la plus longue suite de jours consécutifs', () => {
    expect(longestStreak([])).toBe(0)
    expect(longestStreak(['2026-10-01'])).toBe(1)
    expect(longestStreak(['2026-10-01', '2026-10-02', '2026-10-04', '2026-10-05', '2026-10-06'])).toBe(3)
  })

  it('enchaîne les jours à cheval sur deux mois', () => {
    const dates = ['2026-09-27', '2026-09-28', '2026-09-29', '2026-09-30', '2026-10-01', '2026-10-02', '2026-10-03']
    expect(longestStreak(dates)).toBe(7)
  })
})
