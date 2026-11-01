import type { Response } from 'express'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AuthRequest } from '../middleware/auth.js'

const queryMock = vi.fn()
vi.mock('../db.js', () => ({ default: { query: (...args: unknown[]) => queryMock(...args), connect: vi.fn() } }))
vi.mock('fs', () => ({ default: { existsSync: () => false, rmSync: vi.fn() } }))
vi.mock('@aws-sdk/client-s3', () => {
  class Command { constructor(public input: unknown) {} }
  return {
    S3Client: class { send = vi.fn() },
    CopyObjectCommand: class extends Command {},
    DeleteObjectCommand: class extends Command {},
    PutObjectCommand: class extends Command {}
  }
})

const { voyagesRoutes } = await import('./voyages.js')

function fakeRes(): Response & { json: ReturnType<typeof vi.fn>; status: ReturnType<typeof vi.fn> } {
  return { json: vi.fn(), status: vi.fn().mockReturnThis() } as never
}
const req = (userId: number, body: unknown) =>
  ({ params: { folder: 'japon' }, body, userId: String(userId) }) as unknown as AuthRequest

const album = { id: 1, folder: 'japon', user_id: 7, visibility: 'public' }

describe('setPhotosDate', () => {
  beforeEach(() => queryMock.mockReset())

  it('refuse une date invalide, future ou une liste vide', async () => {
    for (const body of [
      { photoIds: [1], date: '2023-02-30' },
      { photoIds: [1], date: '15/04/2023' },
      { photoIds: [1], date: '2999-01-01' },
      { photoIds: [], date: '2023-04-15' }
    ]) {
      const res = fakeRes()
      await voyagesRoutes.setPhotosDate(req(7, body), res)
      expect(res.status).toHaveBeenCalledWith(400)
    }
    expect(queryMock).not.toHaveBeenCalled()
  })

  it("un membre ne change pas la date des photos d'un autre", async () => {
    queryMock.mockResolvedValueOnce({ rows: [album] }).mockResolvedValueOnce({ rows: [{ id: 50, user_id: 7 }] })
    const res = fakeRes()
    await voyagesRoutes.setPhotosDate(req(8, { photoIds: [3], date: '2023-04-15' }), res)
    expect(res.status).toHaveBeenCalledWith(403)
    expect(queryMock).toHaveBeenCalledTimes(2)
  })

  it('photo introuvable dans cet album : 404', async () => {
    queryMock.mockResolvedValueOnce({ rows: [album] }).mockResolvedValueOnce({ rows: [{ id: 50, user_id: 7 }] })
    const res = fakeRes()
    await voyagesRoutes.setPhotosDate(req(7, { photoIds: [3, 4], date: '2023-04-15' }), res)
    expect(res.status).toHaveBeenCalledWith(404)
  })

  it("l'auteur des photos change leur date", async () => {
    queryMock
      .mockResolvedValueOnce({ rows: [album] })
      .mockResolvedValueOnce({ rows: [{ id: 50, user_id: 8 }, { id: 51, user_id: 8 }] })
      .mockResolvedValueOnce({ rowCount: 2 })
    const res = fakeRes()
    await voyagesRoutes.setPhotosDate(req(8, { photoIds: [3, 4], date: '2023-04-15' }), res)
    expect(queryMock.mock.calls[2]).toEqual(['UPDATE photos SET date = $1 WHERE id = ANY($2::int[])', ['2023-04-15', [50, 51]]])
    expect(res.json).toHaveBeenCalledWith({ success: true, updated: 2, date: '2023-04-15' })
  })
})
