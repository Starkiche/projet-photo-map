import { beforeEach, describe, expect, it, vi } from 'vitest'

const queryMock = vi.fn()
vi.mock('../db.js', () => ({ default: { query: (...args: unknown[]) => queryMock(...args) } }))
const ensureChallengeMock = vi.fn()
vi.mock('../routes/challenges.js', () => ({ ensureChallenge: (...args: unknown[]) => ensureChallengeMock(...args) }))
const sendPushMock = vi.fn().mockResolvedValue(1)
const publicKeyMock = vi.fn(() => 'cle' as string | null)
vi.mock('./push.js', () => ({
  pushPublicKey: () => publicKeyMock(),
  sendPushToUser: (...args: unknown[]) => sendPushMock(...args)
}))

const { REMINDER_TEXTS, parisHour, reminderText, runDailyChallengeReminder } = await import('./challengeReminder.js')

// 21 novembre 2026 (heure d'hiver, Paris = UTC+1).
const at = (parisHourValue: number) => new Date(Date.UTC(2026, 10, 21, parisHourValue - 1, 0))

describe('reminderText', () => {
  it('change chaque jour et reste le même pour une date donnée', () => {
    expect(reminderText('2026-11-21')).toBe(reminderText('2026-11-21'))
    expect(reminderText('2026-11-21')).not.toBe(reminderText('2026-11-22'))
    const week = ['15', '16', '17', '18', '19', '20', '21'].map((d) => reminderText(`2026-11-${d}`))
    expect(new Set(week).size).toBe(REMINDER_TEXTS.length)
  })
})

describe('parisHour', () => {
  it("donne l'heure de Paris", () => {
    expect(parisHour(at(10))).toBe(10)
    expect(parisHour(at(0))).toBe(0)
  })
})

describe('runDailyChallengeReminder', () => {
  beforeEach(() => {
    queryMock.mockReset()
    sendPushMock.mockClear()
    ensureChallengeMock.mockReset().mockResolvedValue({ challenge_date: '2026-11-21', disabled: false })
    publicKeyMock.mockReturnValue('cle')
  })

  it("n'envoie rien avant 10h ni après 14h", async () => {
    expect(await runDailyChallengeReminder(at(9))).toBe(0)
    expect(await runDailyChallengeReminder(at(14))).toBe(0)
    expect(queryMock).not.toHaveBeenCalled()
  })

  it('envoie une fois aux comptes abonnés qui gardent la catégorie Défi', async () => {
    queryMock
      .mockResolvedValueOnce({ rows: [{ job: 'daily_challenge_reminder' }] })
      .mockResolvedValueOnce({ rows: [{ id: 1, push_prefs: null }, { id: 2, push_prefs: { challenge: false } }, { id: 3, push_prefs: { likes: false } }] })
    expect(await runDailyChallengeReminder(at(10))).toBe(2)
    expect(sendPushMock.mock.calls.map((c) => c[0])).toEqual([1, 3])
    expect(sendPushMock.mock.calls[0]![1]).toMatchObject({ title: 'Défi du jour', url: '/defi', body: reminderText('2026-11-21') })
  })

  it("ne renvoie pas si le rappel du jour est déjà parti", async () => {
    queryMock.mockResolvedValueOnce({ rows: [] })
    expect(await runDailyChallengeReminder(at(11))).toBe(0)
    expect(ensureChallengeMock).not.toHaveBeenCalled()
    expect(sendPushMock).not.toHaveBeenCalled()
  })

  it("n'envoie rien s'il n'y a pas de défi aujourd'hui", async () => {
    queryMock.mockResolvedValueOnce({ rows: [{ job: 'daily_challenge_reminder' }] })
    ensureChallengeMock.mockResolvedValue({ challenge_date: '2026-11-21', disabled: true })
    expect(await runDailyChallengeReminder(at(10))).toBe(0)
    expect(sendPushMock).not.toHaveBeenCalled()
  })

  it('ne fait rien sans clés de notification', async () => {
    publicKeyMock.mockReturnValue(null)
    expect(await runDailyChallengeReminder(at(10))).toBe(0)
    expect(queryMock).not.toHaveBeenCalled()
  })
})
