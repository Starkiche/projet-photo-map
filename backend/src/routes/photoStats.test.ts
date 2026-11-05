import type { Response } from 'express'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AuthRequest } from '../middleware/auth.js'

const queryMock = vi.fn()
const canViewMock = vi.fn()
vi.mock('../db.js', () => ({ default: { query: (...args: unknown[]) => queryMock(...args) } }))
vi.mock('../lib/sharedAlbums.js', () => ({ canViewAlbumContent: (...args: unknown[]) => canViewMock(...args) }))
vi.mock('../lib/ownership.js', () => ({ currentUserId: (req: { user?: { id: number } }) => req.user?.id }))

const { photoStatsRoutes, recordPhotoDownload } = await import('./photoStats.js')

function fakeRes(): Response {
  return { json: vi.fn(), status: vi.fn().mockReturnThis() } as unknown as Response
}
const req = (userId: number, id = '12') => ({ params: { id }, user: { id: userId } }) as unknown as AuthRequest

describe('photoStatsRoutes.recordView', () => {
  beforeEach(() => {
    queryMock.mockReset()
    canViewMock.mockReset()
    canViewMock.mockResolvedValue(true)
  })

  it('première vue du jour par un autre : enregistrée et comptée', async () => {
    queryMock
      .mockResolvedValueOnce({ rows: [{ user_id: 1, views: 4, downloads: 2 }] })
      .mockResolvedValueOnce({ rows: [{ photo_id: 12 }] })
      .mockResolvedValueOnce({ rows: [{ views: 5 }] })
    const res = fakeRes()
    await photoStatsRoutes.recordView(req(7), res)
    expect(queryMock.mock.calls[1][0]).toContain('INSERT INTO photo_views')
    expect(queryMock.mock.calls[1][1]).toEqual([12, 7])
    expect(res.json).toHaveBeenCalledWith({ views: 5, downloads: 2 })
  })

  it('déjà vue aujourd’hui : pas de nouvelle vue', async () => {
    queryMock.mockResolvedValueOnce({ rows: [{ user_id: 1, views: 4, downloads: 2 }] }).mockResolvedValueOnce({ rows: [] })
    const res = fakeRes()
    await photoStatsRoutes.recordView(req(7), res)
    expect(queryMock).toHaveBeenCalledTimes(2)
    expect(res.json).toHaveBeenCalledWith({ views: 4, downloads: 2 })
  })

  it('le propriétaire ne compte pas', async () => {
    queryMock.mockResolvedValueOnce({ rows: [{ user_id: 7, views: 4, downloads: 2 }] })
    const res = fakeRes()
    await photoStatsRoutes.recordView(req(7), res)
    expect(queryMock).toHaveBeenCalledTimes(1)
    expect(res.json).toHaveBeenCalledWith({ views: 4, downloads: 2 })
  })

  it('photo invisible pour cette personne : 404, rien enregistré', async () => {
    queryMock.mockResolvedValueOnce({ rows: [{ user_id: 1, views: 4, downloads: 2 }] })
    canViewMock.mockResolvedValue(false)
    const res = fakeRes()
    await photoStatsRoutes.recordView(req(7), res)
    expect(res.status).toHaveBeenCalledWith(404)
    expect(queryMock).toHaveBeenCalledTimes(1)
  })

  it('identifiant invalide : 400', async () => {
    const res = fakeRes()
    await photoStatsRoutes.recordView(req(7, 'abc'), res)
    expect(res.status).toHaveBeenCalledWith(400)
    expect(queryMock).not.toHaveBeenCalled()
  })
})

describe('recordPhotoDownload', () => {
  it('incrémente hors propriétaire, sans jamais lever', async () => {
    queryMock.mockReset()
    queryMock.mockResolvedValueOnce({ rows: [] })
    await recordPhotoDownload(12, 7)
    expect(queryMock.mock.calls[0][0]).toContain('user_id IS DISTINCT FROM $2')
    expect(queryMock.mock.calls[0][1]).toEqual([12, 7])
    queryMock.mockRejectedValueOnce(new Error('db down'))
    await expect(recordPhotoDownload(12, 7)).resolves.toBeUndefined()
  })
})
