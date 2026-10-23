import type { Response } from 'express'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AuthRequest } from '../middleware/auth.js'

const queryMock = vi.fn()
vi.mock('../db.js', () => ({ default: { query: (...args: unknown[]) => queryMock(...args) } }))
vi.mock('../lib/storage.js', () => ({ uploadHelpImageToR2: vi.fn() }))

const { helpRoutes } = await import('./help.js')
const { HELP_SEED, PREMIUM_HELP_CATEGORY, TRIP_PLANS_HELP_CATEGORY, refreshTripPlansHelp, seedHelpAdditions } = await import('../lib/helpSeed.js')

function fakeRes(): Response {
  return { json: vi.fn(), status: vi.fn().mockReturnThis() } as unknown as Response
}
const req = (isAdmin: boolean, extra: Record<string, unknown> = {}) =>
  ({ userId: '1', isAdmin, params: {}, query: {}, body: {}, ...extra }) as unknown as AuthRequest

describe('help center', () => {
  beforeEach(() => queryMock.mockReset())

  it('hides drafts from regular users', async () => {
    queryMock.mockResolvedValueOnce({ rows: [] }).mockResolvedValueOnce({ rows: [] })
    await helpRoutes.list(req(false), fakeRes())
    expect(String(queryMock.mock.calls[1]![0])).toContain('WHERE published')
  })

  it('shows drafts to admins', async () => {
    queryMock.mockResolvedValueOnce({ rows: [] }).mockResolvedValueOnce({ rows: [] })
    await helpRoutes.list(req(true), fakeRes())
    expect(String(queryMock.mock.calls[1]![0])).not.toContain('WHERE published')
  })

  it('a draft topic is not found for regular users', async () => {
    queryMock.mockResolvedValueOnce({ rows: [{ id: 1, category_id: 1, slug: 'x', published: false }] })
    const res = fakeRes()
    await helpRoutes.get(req(false, { params: { slug: 'x' } }), res)
    expect(res.status).toHaveBeenCalledWith(404)
  })

  it('refuses to delete a category that still has topics', async () => {
    queryMock.mockResolvedValueOnce({ rows: [{ count: '3' }] })
    const res = fakeRes()
    await helpRoutes.deleteCategory(req(true, { params: { id: '2' } }) as never, res)
    expect(res.status).toHaveBeenCalledWith(409)
    expect(queryMock).toHaveBeenCalledTimes(1)
  })

  it('escapes LIKE wildcards in the search', async () => {
    queryMock.mockResolvedValueOnce({ rows: [] })
    await helpRoutes.search(req(false, { query: { q: '100%' } }), fakeRes())
    expect(queryMock.mock.calls[0]![1]).toEqual(['%100\\%%'])
  })

  it('seed content: unique slugs and non-empty topics', () => {
    const slugs = HELP_SEED.flatMap((c) => c.topics.map((t) => t.slug))
    expect(new Set(slugs).size).toBe(slugs.length)
    expect(slugs.length).toBeGreaterThanOrEqual(40)
    HELP_SEED.forEach((c) => c.topics.forEach((t) => expect(t.content.length).toBeGreaterThan(50)))
  })

  it('adds the Premium category once to an existing help center, before « Compte »', async () => {
    queryMock.mockImplementation(async (query: unknown) => {
      const sql = String(query)
      if (sql.startsWith('SELECT 1 FROM settings')) return { rows: [] }
      if (sql.startsWith('SELECT slug')) return { rows: [] }
      if (sql.includes("title = 'Compte'")) return { rows: [{ position: 9 }] }
      if (sql.startsWith('INSERT INTO help_categories')) return { rows: [{ id: 42 }] }
      return { rows: [] }
    })
    await seedHelpAdditions()
    const sqls = queryMock.mock.calls.map((c) => String(c[0]))
    expect(sqls.some((q) => q.startsWith('UPDATE help_categories SET position = position + 1'))).toBe(true)
    expect(queryMock.mock.calls.find((c) => String(c[0]).startsWith('INSERT INTO help_categories'))![1]).toEqual(['Offre Premium', 'mdiCrownOutline', 9])
    expect(sqls.filter((q) => q.includes('INSERT INTO help_topics'))).toHaveLength(PREMIUM_HELP_CATEGORY.topics.length)
    expect(sqls.some((q) => q.startsWith('INSERT INTO settings'))).toBe(true)
  })

  it('refreshes the trip plans help once: existing topics updated, new ones added', async () => {
    queryMock.mockImplementation(async (query: unknown, params?: unknown[]) => {
      const sql = String(query)
      // v2 à faire, v3 (archivage) déjà faite.
      if (sql.startsWith('SELECT 1 FROM settings')) return { rows: params?.[0] === 'help_seed_trip_plans_v2' ? [] : [{}] }
      if (sql.startsWith('SELECT id FROM help_categories')) return { rows: [{ id: 7 }] }
      // 2 sujets existaient déjà (mis à jour), les autres sont nouveaux.
      if (sql.startsWith('UPDATE help_topics')) return { rowCount: ['creer-plan-voyage', 'participants-budget'].includes(String(params?.[4])) ? 1 : 0 }
      return { rows: [] }
    })
    await refreshTripPlansHelp()
    const inserts = queryMock.mock.calls.filter((c) => String(c[0]).includes('INSERT INTO help_topics'))
    expect(inserts).toHaveLength(TRIP_PLANS_HELP_CATEGORY.topics.length - 2)
    expect(inserts.every((c) => (c[1] as unknown[])[0] === 7)).toBe(true)
    expect(queryMock.mock.calls.some((c) => String(c[0]).startsWith('INSERT INTO settings'))).toBe(true)
  })

  it('trip plans help v3: only the duplicate / archive topic is updated', async () => {
    queryMock.mockImplementation(async (query: unknown, params?: unknown[]) => {
      const sql = String(query)
      if (sql.startsWith('SELECT 1 FROM settings')) return { rows: params?.[0] === 'help_seed_trip_plans_v3' ? [] : [{}] }
      if (sql.startsWith('SELECT id FROM help_categories')) return { rows: [{ id: 7 }] }
      if (sql.startsWith('UPDATE help_topics')) return { rowCount: 1 }
      return { rows: [] }
    })
    await refreshTripPlansHelp()
    const updates = queryMock.mock.calls.filter((c) => String(c[0]).startsWith('UPDATE help_topics'))
    expect(updates.map((c) => (c[1] as unknown[])[4])).toEqual(['dupliquer-supprimer-plan'])
    expect(String((updates[0]![1] as unknown[])[3])).toContain('Archiver')
  })

  it('does not re-add the Premium category once done (even if an admin deleted it)', async () => {
    queryMock.mockResolvedValue({ rows: [{ '?column?': 1 }] })
    await seedHelpAdditions()
    expect(queryMock).toHaveBeenCalledTimes(1)
  })
})
