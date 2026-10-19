import type { Response } from 'express'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AuthRequest } from '../middleware/auth.js'

const queryMock = vi.fn()
vi.mock('../db.js', () => ({ default: { query: (...args: unknown[]) => queryMock(...args) } }))
vi.mock('../lib/storage.js', () => ({ uploadHelpImageToR2: vi.fn() }))

const { helpRoutes } = await import('./help.js')
const { HELP_SEED } = await import('../lib/helpSeed.js')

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
})
