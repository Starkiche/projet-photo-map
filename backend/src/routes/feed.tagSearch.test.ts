import type { Response } from 'express'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AuthRequest } from '../middleware/auth.js'

const queryMock = vi.fn()
vi.mock('../db.js', () => ({ default: { query: (...args: unknown[]) => queryMock(...args) } }))

const { feedRoutes } = await import('./feed.js')

function fakeRes(): Response {
  return { json: vi.fn(), status: vi.fn().mockReturnThis() } as unknown as Response
}

describe('feedRoutes.getByTag — searches every tagged photo, not just featured ones', () => {
  beforeEach(() => {
    queryMock.mockReset()
    queryMock.mockResolvedValue({ rows: [] })
  })

  it('does not restrict the search to isDisplayedOnHomePage', async () => {
    const req = { query: { tags: 'mer' }, userId: undefined } as unknown as AuthRequest
    await feedRoutes.getByTag(req, fakeRes())

    expect(queryMock).toHaveBeenCalledTimes(1)
    const [sql] = queryMock.mock.calls[0]
    expect(sql).not.toContain('isDisplayedOnHomePage')
  })

  it('orders featured-first but tolerates a null displayedOnHomePageAt (untagged-until-now photos)', async () => {
    const req = { query: { tags: 'mer' }, userId: undefined } as unknown as AuthRequest
    await feedRoutes.getByTag(req, fakeRes())

    const [sql] = queryMock.mock.calls[0]
    expect(sql).toContain('NULLS LAST')
  })

  it('matches via jsonb containment on the native tags column (no ::jsonb cast needed anymore)', async () => {
    const req = { query: { tags: 'mer,montagne' }, userId: undefined } as unknown as AuthRequest
    await feedRoutes.getByTag(req, fakeRes())

    const [sql, params] = queryMock.mock.calls[0]
    expect(sql).toContain('p.tags @>')
    expect(params).toContain(JSON.stringify(['mer', 'montagne']))
  })
})

describe('voyagesRoutes.getPopularPhotoTags — public endpoint, scoped to public visibility not featured status', () => {
  beforeEach(() => {
    queryMock.mockReset()
    queryMock.mockResolvedValue({ rows: [] })
  })

  it('filters on visibility = public (never leaks tags from private/followers-only photos)', async () => {
    const { voyagesRoutes } = await import('./voyages.js')
    const req = {} as unknown as AuthRequest
    await voyagesRoutes.getPopularPhotoTags(req, fakeRes())

    expect(queryMock).toHaveBeenCalledTimes(1)
    const [sql] = queryMock.mock.calls[0]
    expect(sql).toContain("visibility = 'public'")
    expect(sql).not.toContain('isDisplayedOnHomePage')
    expect(sql).toContain('jsonb_array_elements_text')
  })
})
