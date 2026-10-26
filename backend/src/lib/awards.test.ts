import { beforeEach, describe, expect, it, vi } from 'vitest'

const queryMock = vi.fn()
vi.mock('../db.js', () => ({ default: { query: (...args: unknown[]) => queryMock(...args) } }))
vi.mock('./challengeAchievements.js', () => ({
  getChallengeAchievements: vi.fn().mockResolvedValue([
    { key: 'perfect_score', label: 'Score parfait', description: '', unlocked: true },
    { key: 'streak_7', label: 'Série de 7 jours', description: '', unlocked: false }
  ])
}))

const { checkNewAwards } = await import('./awards.js')

// Compteurs : 1 album (bronze « Premier voyage »), rien d'autre
const mockCounts = () =>
  queryMock
    .mockResolvedValueOnce({ rows: [{ c: '1' }] })
    .mockResolvedValueOnce({ rows: [{ c: '0' }] })
    .mockResolvedValueOnce({ rows: [{ c: '0' }] })
    .mockResolvedValueOnce({ rows: [{ c: '0' }] })

const notifications = () => queryMock.mock.calls.filter(([sql]) => String(sql).includes('INSERT INTO notifications'))

describe('checkNewAwards', () => {
  beforeEach(() => queryMock.mockReset())

  it('notifie seulement les badges / succès nouvellement obtenus', async () => {
    mockCounts()
    // Seul le succès est nouveau (le badge était déjà enregistré)
    queryMock.mockResolvedValueOnce({ rows: [{ award_key: 'achievement:perfect_score' }] })
    queryMock.mockResolvedValue({ rows: [] })
    await checkNewAwards(7)
    const insert = queryMock.mock.calls.find(([sql]) => String(sql).includes('INSERT INTO user_awards'))!
    expect(insert[1]).toEqual([7, ['badge:voyages:bronze', 'achievement:perfect_score']])
    expect(notifications()).toHaveLength(1)
    expect(JSON.parse(notifications()[0]![1][1])).toEqual({ kind: 'achievement', label: 'Score parfait' })
  })

  it('enregistrement initial : aucune notification', async () => {
    mockCounts()
    queryMock.mockResolvedValueOnce({ rows: [{ award_key: 'badge:voyages:bronze' }] })
    await checkNewAwards(7, { notify: false })
    expect(notifications()).toHaveLength(0)
  })
})
