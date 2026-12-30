import type { Response } from 'express'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AuthRequest } from '../middleware/auth.js'

const queryMock = vi.fn()
vi.mock('../db.js', () => ({ default: { query: (...args: unknown[]) => queryMock(...args) } }))

const { voyagesRoutes } = await import('./voyages.js')

function fakeRes(): Response {
  return { json: vi.fn() } as unknown as Response
}

describe('voyagesRoutes.loadPhotosFromAllFolders', () => {
  beforeEach(() => {
    queryMock.mockReset()
    queryMock.mockResolvedValue({ rows: [] })
  })

  it('does not restrict to home-page photos by default', async () => {
    const req = { query: {}, userId: '7' } as unknown as AuthRequest
    await voyagesRoutes.loadPhotosFromAllFolders(req, fakeRes())

    expect(queryMock).toHaveBeenCalledTimes(1)
    const [sql] = queryMock.mock.calls[0]
    expect(sql).not.toContain('isDisplayedOnHomePage')
  })

  it('restricts the query to isDisplayedOnHomePage when onHomePage=true, avoiding a full-library fetch', async () => {
    const req = { query: { onHomePage: 'true' }, userId: '7' } as unknown as AuthRequest
    await voyagesRoutes.loadPhotosFromAllFolders(req, fakeRes())

    expect(queryMock).toHaveBeenCalledTimes(1)
    const [sql] = queryMock.mock.calls[0]
    expect(sql).toContain('"isDisplayedOnHomePage" = true')
  })

  it('ignores any other value for onHomePage (only the literal "true" opts in)', async () => {
    const req = { query: { onHomePage: 'yes' }, userId: '7' } as unknown as AuthRequest
    await voyagesRoutes.loadPhotosFromAllFolders(req, fakeRes())

    const [sql] = queryMock.mock.calls[0]
    expect(sql).not.toContain('isDisplayedOnHomePage')
  })

  it('points=1 : position et miniature seulement, sans vidéos ni photos sans position', async () => {
    process.env.R2_PUBLIC_URL = 'https://pub-test.r2.dev'
    queryMock.mockResolvedValueOnce({
      rows: [{ id: 4, voyage_folder: 'x', url: 'https://pub-test.r2.dev/a.webp', grid_thumb_key: 'a-grid.webp', grid_thumb_src: 'https://pub-test.r2.dev/a.webp', latitude: 1, longitude: 2 }]
    })
    const res = fakeRes()
    await voyagesRoutes.loadPhotosFromAllFolders({ query: { points: '1' }, userId: '7' } as unknown as AuthRequest, res)

    const [sql] = queryMock.mock.calls[0]
    expect(sql).not.toContain('p.*')
    expect(sql).toContain("p.type IS DISTINCT FROM 'video' AND p.latitude <> 0 AND p.longitude <> 0")
    expect(res.json).toHaveBeenCalledWith([{ dbId: 4, latitude: 1, longitude: 2, imageUrl: 'https://pub-test.r2.dev/a-grid.webp' }])
  })

  it('points et ids gardent les règles de visibilité chez un autre', async () => {
    for (const query of [{ points: '1' }, { ids: '3,abc,5' }]) {
      queryMock.mockReset()
      queryMock.mockResolvedValueOnce({ rows: [{ id: 9 }] }).mockResolvedValue({ rows: [] })
      await voyagesRoutes.loadPhotosFromAllFolders({ query: { ...query, username: 'autre' }, userId: '7' } as unknown as AuthRequest, fakeRes())
      const [sql, params] = queryMock.mock.calls[1]
      expect(sql).toContain('p.visibility')
      expect(sql).toContain('v.visibility')
      expect(params.slice(0, 2)).toEqual([9, 7])
      if ('ids' in query) {
        expect(sql).toContain('AND p.id = ANY($3::int[])')
        expect(params[2]).toEqual([3, 5])
      }
    }
  })
})
