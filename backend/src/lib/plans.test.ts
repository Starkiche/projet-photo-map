import { beforeEach, describe, expect, it, vi } from 'vitest'

const queryMock = vi.fn()
vi.mock('../db.js', () => ({ default: { query: (...args: unknown[]) => queryMock(...args) } }))
const usageMock = vi.fn()
const deleteR2Mock = vi.fn().mockResolvedValue(undefined)
vi.mock('./storage.js', () => ({ getUserPhotosUsageMb: (...a: unknown[]) => usageMock(...a), PHOTO_STORED_MB_SQL: 'p.size', deleteR2Object: (...a: unknown[]) => deleteR2Mock(...a) }))
const emailMock = vi.fn().mockResolvedValue(undefined)
vi.mock('./email.js', () => ({ sendPlanEmail: (...a: unknown[]) => emailMock(...a) }))
const notifyMock = vi.fn().mockResolvedValue(undefined)
vi.mock('./sharedAlbums.js', () => ({ notify: (...a: unknown[]) => notifyMock(...a) }))
vi.mock('./challengePhotos.js', () => ({ retireChallengePhotos: vi.fn().mockResolvedValue(undefined) }))

const { runPremiumLifecycle, getUserPlan, PLAN_LIMITS } = await import('./plans.js')

const DAY = 24 * 3600 * 1000
const FREE_MB = PLAN_LIMITS.free.storageMb
const endedAt = new Date('2026-10-01T10:00:00Z')
const user = (extra: Record<string, unknown> = {}) => ({
  id: 7,
  username: 'martin',
  email: 'm@example.com',
  first_name: 'Martin',
  display_name: null,
  plan: 'free',
  premium_until: null,
  premium_ended_at: endedAt,
  premium_reminder_sent_at: null,
  premium_cleanup_at: null,
  ...extra
})

// Réponses aux requêtes selon leur contenu (pas leur ordre).
const route = (handlers: [RegExp, unknown[]][]) =>
  queryMock.mockImplementation((sql: string) => {
    const hit = handlers.find(([re]) => re.test(sql))
    return Promise.resolve({ rows: hit ? hit[1] : [] })
  })

describe('runPremiumLifecycle', () => {
  beforeEach(() => {
    queryMock.mockReset()
    usageMock.mockReset()
    emailMock.mockClear()
    notifyMock.mockClear()
    deleteR2Mock.mockClear()
  })

  it("ne fait rien avant 7 jours (déjà prévenu à la fin du premium)", async () => {
    route([[/plan = 'free' AND premium_ended_at IS NOT NULL/, [user()]]])
    usageMock.mockResolvedValue(FREE_MB + 2048)
    await runPremiumLifecycle(new Date(endedAt.getTime() + 3 * DAY))
    expect(emailMock).not.toHaveBeenCalled()
    expect(queryMock.mock.calls.some(([sql]) => String(sql).startsWith('DELETE FROM photos'))).toBe(false)
  })

  it('envoie le rappel à J+7, une seule fois', async () => {
    route([[/plan = 'free' AND premium_ended_at IS NOT NULL/, [user()]]])
    usageMock.mockResolvedValue(FREE_MB + 2048)
    await runPremiumLifecycle(new Date(endedAt.getTime() + 8 * DAY))
    expect(emailMock).toHaveBeenCalledTimes(1)
    expect(emailMock.mock.calls[0]![1]).toMatchObject({ kind: 'premium_reminder' })
    expect(queryMock).toHaveBeenCalledWith('UPDATE users SET premium_reminder_sent_at = NOW() WHERE id = $1', [7])

    emailMock.mockClear()
    route([[/plan = 'free' AND premium_ended_at IS NOT NULL/, [user({ premium_reminder_sent_at: new Date() })]]])
    await runPremiumLifecycle(new Date(endedAt.getTime() + 9 * DAY))
    expect(emailMock).not.toHaveBeenCalled()
  })

  it('à J+15, supprime les photos les plus récentes jusqu’à repasser sous le quota gratuit', async () => {
    // 2 Go de trop ; photos déjà triées par le SQL (albums récents d'abord) : 1,5 Go + 1 Go suffisent.
    const photos = [
      { id: 30, stored_mb: 1536, publicId: 'k30', videoKey: null, originalPhoto: null, voyage_folder: 'recent', title: 'Récent', isMain: true, url: 'u30' },
      { id: 29, stored_mb: 1024, publicId: 'k29', videoKey: 'v29', originalPhoto: null, voyage_folder: 'recent', title: 'Récent', isMain: false, url: 'u29' },
      { id: 12, stored_mb: 900, publicId: 'k12', videoKey: null, originalPhoto: null, voyage_folder: 'ancien', title: 'Ancien', isMain: false, url: 'u12' }
    ]
    route([
      [/plan = 'free' AND premium_ended_at IS NOT NULL/, [user()]],
      [/ORDER BY v\.created_at DESC, p\.id DESC/, photos]
    ])
    usageMock.mockResolvedValue(FREE_MB + 2048)
    await runPremiumLifecycle(new Date(endedAt.getTime() + 15 * DAY + 1000))

    const del = queryMock.mock.calls.find(([sql]) => String(sql).startsWith('DELETE FROM photos'))!
    expect(del[1]).toEqual([[30, 29]])
    expect(deleteR2Mock.mock.calls.map(([k]) => k)).toEqual(['k30', 'k29', 'v29'])
    expect(emailMock.mock.calls[0]![1]).toMatchObject({ kind: 'premium_cleanup' })
    expect(queryMock).toHaveBeenCalledWith('UPDATE users SET premium_cleanup_at = NOW() WHERE id = $1', [7])
  })

  it('ne supprime rien si le compte est repassé sous le quota gratuit', async () => {
    route([[/plan = 'free' AND premium_ended_at IS NOT NULL/, [user()]]])
    usageMock.mockResolvedValue(FREE_MB - 10)
    await runPremiumLifecycle(new Date(endedAt.getTime() + 20 * DAY))
    expect(queryMock.mock.calls.some(([sql]) => String(sql).startsWith('DELETE FROM photos'))).toBe(false)
    expect(queryMock).toHaveBeenCalledWith('UPDATE users SET premium_cleanup_at = NOW() WHERE id = $1', [7])
    expect(emailMock).not.toHaveBeenCalled()
  })

  it('premium arrivé à échéance : repasse en gratuit, met de côté les designs premium, prévient', async () => {
    const until = new Date('2026-10-20T00:00:00Z')
    route([[/plan = 'premium' AND premium_until IS NOT NULL/, [user({ plan: 'premium', premium_until: until, premium_ended_at: null })]]])
    usageMock.mockResolvedValue(FREE_MB + 500)
    await runPremiumLifecycle(new Date('2026-10-21T00:00:00Z'))
    expect(queryMock.mock.calls.some(([sql, p]) => String(sql).includes("plan = 'free'") && (p as unknown[])[1] === until)).toBe(true)
    expect(queryMock.mock.calls.some(([sql]) => String(sql).includes('SET premium_card_style = card_style, card_style = NULL'))).toBe(true)
    expect(emailMock.mock.calls[0]![1]).toMatchObject({ kind: 'premium_ended' })
    expect(notifyMock).toHaveBeenCalledWith(expect.objectContaining({ type: 'premium_ended' }))
  })

  it('premium arrivé à échéance : supprime la déco de la bibliothèque, garde albums et objets gagnés', async () => {
    const until = new Date('2026-10-20T00:00:00Z')
    const layout = { shelves: [{ id: 'e1', label: 'A', items: [1, 'deco:plant-ab12', 'frame:5-cd34', 'earn:globe'] }] }
    route([
      [/plan = 'premium' AND premium_until IS NOT NULL/, [user({ plan: 'premium', premium_until: until, premium_ended_at: null })]],
      [/SELECT library_layout FROM users/, [{ library_layout: layout }]]
    ])
    usageMock.mockResolvedValue(FREE_MB - 10)
    await runPremiumLifecycle(new Date('2026-10-21T00:00:00Z'))
    const update = queryMock.mock.calls.find(([sql]) => String(sql).startsWith('UPDATE users SET library_layout'))!
    expect(JSON.parse((update[1] as unknown[])[1] as string).shelves[0].items).toEqual([1, 'earn:globe'])
  })
})

describe('getUserPlan (abonnement)', () => {
  beforeEach(() => queryMock.mockReset())
  const until = new Date(Date.now() + 10 * DAY)
  const since = new Date('2026-09-01T10:00:00Z')

  it('prochain paiement à la date de fin tant que non résilié', async () => {
    route([[/FROM users WHERE id/, [user({ plan: 'premium', premium_until: until, premium_ended_at: null, premium_since: since })]]])
    const plan = await getUserPlan(7)
    expect(plan.premiumSince).toBe(since.toISOString())
    expect(plan.nextPaymentAt).toBe(until.toISOString())
    expect(plan.cancelAtPeriodEnd).toBe(false)
  })

  it('résilié : premium jusqu’à la date de fin, sans prochain paiement', async () => {
    route([[/FROM users WHERE id/, [user({ plan: 'premium', premium_until: until, premium_ended_at: null, premium_cancel_at_period_end: true })]]])
    const plan = await getUserPlan(7)
    expect(plan.isPremium).toBe(true)
    expect(plan.premiumUntil).toBe(until.toISOString())
    expect(plan.nextPaymentAt).toBeNull()
    expect(plan.cancelAtPeriodEnd).toBe(true)
  })
})
