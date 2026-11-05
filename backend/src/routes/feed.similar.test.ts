import type { Response } from 'express'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AuthRequest } from '../middleware/auth.js'

const queryMock = vi.fn()
const canViewMock = vi.fn()
vi.mock('../db.js', () => ({ default: { query: (...args: unknown[]) => queryMock(...args) } }))
vi.mock('../lib/sharedAlbums.js', () => ({ canViewAlbumContent: (...args: unknown[]) => canViewMock(...args) }))

const { feedRoutes } = await import('./feed.js')

function fakeRes(): Response {
  return { json: vi.fn(), status: vi.fn().mockReturnThis() } as unknown as Response
}
const req = (id: string, limit?: string) => ({ params: { id }, query: limit ? { limit } : {} }) as unknown as AuthRequest

describe('feedRoutes.getSimilar', () => {
  beforeEach(() => {
    queryMock.mockReset()
    canViewMock.mockReset()
    canViewMock.mockResolvedValue(true)
  })

  it('classe par nombre de tags en commun, sans la photo elle-même', async () => {
    queryMock.mockResolvedValueOnce({ rows: [{ tags: ['mer', 'plage', 'soleil'] }] }).mockResolvedValueOnce({
      rows: [{ id: 5, photo_id: 1, voyage_folder: 'f', title: 't', url: 'u', thumb: 'th', full: 'fu', tags: ['mer', 'plage'], displayedOnHomePageAt: null, owner_username: 'a', owner_display_name: null, owner_avatar_url: null, shared_tags: '2' }]
    })
    const res = fakeRes()
    await feedRoutes.getSimilar(req('12', '10'), res)
    const [sql, params] = queryMock.mock.calls[1]
    expect(sql).toContain('ORDER BY shared_tags DESC')
    expect(sql).toContain('p.id <> $1')
    expect(sql).toContain('p.tags ?| $2::text[]')
    expect(params).toEqual([12, ['mer', 'plage', 'soleil'], 10])
    const payload = (res.json as ReturnType<typeof vi.fn>).mock.calls[0][0]
    expect(payload.photos[0]).toMatchObject({ dbId: 5, sharedTagCount: 2 })
  })

  it('photo sans tag : liste vide, pas de recherche', async () => {
    queryMock.mockResolvedValueOnce({ rows: [{ tags: [] }] })
    const res = fakeRes()
    await feedRoutes.getSimilar(req('12'), res)
    expect(queryMock).toHaveBeenCalledTimes(1)
    expect(res.json).toHaveBeenCalledWith({ photos: [] })
  })

  it('photo non visible : 404 (ses tags ne fuitent pas)', async () => {
    queryMock.mockResolvedValueOnce({ rows: [{ tags: ['mer'] }] })
    canViewMock.mockResolvedValue(false)
    const res = fakeRes()
    await feedRoutes.getSimilar(req('12'), res)
    expect(res.status).toHaveBeenCalledWith(404)
    expect(queryMock).toHaveBeenCalledTimes(1)
  })

  it('limite plafonnée à 48', async () => {
    queryMock.mockResolvedValueOnce({ rows: [{ tags: ['mer'] }] }).mockResolvedValueOnce({ rows: [] })
    await feedRoutes.getSimilar(req('12', '500'), fakeRes())
    expect(queryMock.mock.calls[1][1][2]).toBe(48)
  })
})
