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
const retireMock = vi.fn()
const restoreMock = vi.fn()
vi.mock('../lib/challengePhotos.js', () => ({
  retireChallengePhotos: (...args: unknown[]) => retireMock(...args),
  restoreChallengePhotos: (...args: unknown[]) => restoreMock(...args)
}))

const { voyagesRoutes } = await import('./voyages.js')

function fakeRes(): Response & { json: ReturnType<typeof vi.fn>; status: ReturnType<typeof vi.fn> } {
  return { json: vi.fn(), status: vi.fn().mockReturnThis() } as never
}
const req = (userId: number, body: unknown) =>
  ({ params: { folder: 'japon' }, body, userId: String(userId) }) as unknown as AuthRequest

const album = { id: 1, folder: 'japon', user_id: 7, visibility: 'public' }

describe('setPhotosVisibility', () => {
  beforeEach(() => {
    queryMock.mockReset()
    retireMock.mockReset()
    restoreMock.mockReset()
  })

  it('refuse une visibilité inconnue (friends…) ou une liste vide', async () => {
    for (const body of [{ photoIds: [1], visibility: 'friends' }, { photoIds: [], visibility: 'private' }]) {
      const res = fakeRes()
      await voyagesRoutes.setPhotosVisibility(req(7, body), res)
      expect(res.status).toHaveBeenCalledWith(400)
    }
    expect(queryMock).not.toHaveBeenCalled()
  })

  it("un membre ne change pas la visibilité des photos d'un autre", async () => {
    queryMock
      .mockResolvedValueOnce({ rows: [album] })
      .mockResolvedValueOnce({ rows: [{ id: 50, user_id: 7 }] })
    const res = fakeRes()
    await voyagesRoutes.setPhotosVisibility(req(8, { photoIds: [3], visibility: 'private' }), res)
    expect(res.status).toHaveBeenCalledWith(403)
    expect(queryMock).toHaveBeenCalledTimes(2)
  })

  it('privée : mise à jour, retirée de « à la une » et du défi', async () => {
    queryMock
      .mockResolvedValueOnce({ rows: [album] })
      .mockResolvedValueOnce({ rows: [{ id: 50, user_id: 7 }, { id: 51, user_id: 7 }] })
      .mockResolvedValueOnce({ rows: [] })
      // Couverture (refreshAlbumCover) : la photo 50, devenue privée, ne peut plus couvrir l'album public
      .mockResolvedValueOnce({ rows: [{ id: 1, picture: 'a.webp', visibility: 'public', is_shared: false }] })
      .mockResolvedValueOnce({ rows: [{ id: 50, url: 'a.webp', full: null, visibility: 'private' }, { id: 52, url: 'c.webp', full: null, visibility: 'public' }] })
      .mockResolvedValue({ rows: [] })
    const res = fakeRes()
    await voyagesRoutes.setPhotosVisibility(req(7, { photoIds: [3, 4], visibility: 'private' }), res)
    const [sql, params] = queryMock.mock.calls[2]!
    expect(sql).toContain('UPDATE photos SET visibility = $1')
    expect(sql).toContain('"isDisplayedOnHomePage" = CASE WHEN $1 = \'public\'')
    expect(params).toEqual(['private', [50, 51]])
    expect(retireMock).toHaveBeenCalledWith({ photoIds: [50, 51] })
    expect(restoreMock).not.toHaveBeenCalled()
    expect(queryMock).toHaveBeenCalledWith('UPDATE voyages SET picture = $1 WHERE id = $2', ['c.webp', 1])
    expect(res.json).toHaveBeenCalledWith({ success: true, updated: 2, visibility: 'private', picture: 'c.webp' })
  })

  it("le créateur d'un album partagé peut changer celle des photos d'un membre ; redevenue publique, elle retrouve le défi", async () => {
    queryMock
      .mockResolvedValueOnce({ rows: [album] })
      .mockResolvedValueOnce({ rows: [{ id: 60, user_id: 8 }] })
      .mockResolvedValue({ rows: [] })
    const res = fakeRes()
    await voyagesRoutes.setPhotosVisibility(req(7, { photoIds: [9], visibility: 'public' }), res)
    expect(restoreMock).toHaveBeenCalledWith({ photoIds: [60] })
    expect(retireMock).not.toHaveBeenCalled()
  })
})

describe("setPhotosVisibility — l'album contraint les choix", () => {
  beforeEach(() => queryMock.mockReset())

  it('album abonnés : une photo ne peut pas être publique', async () => {
    queryMock
      .mockResolvedValueOnce({ rows: [{ ...album, visibility: 'followers' }] })
      .mockResolvedValueOnce({ rows: [{ id: 50, user_id: 7 }] })
    const res = fakeRes()
    await voyagesRoutes.setPhotosVisibility(req(7, { photoIds: [3], visibility: 'public' }), res)
    expect(res.status).toHaveBeenCalledWith(400)
    expect(queryMock).toHaveBeenCalledTimes(2)
  })

  it('album privé : seulement privé', async () => {
    queryMock
      .mockResolvedValueOnce({ rows: [{ ...album, visibility: 'private' }] })
      .mockResolvedValueOnce({ rows: [{ id: 50, user_id: 7 }] })
    const res = fakeRes()
    await voyagesRoutes.setPhotosVisibility(req(7, { photoIds: [3], visibility: 'followers' }), res)
    expect(res.status).toHaveBeenCalledWith(400)
  })
})

describe('setPhotosVisibility — album partagé', () => {
  beforeEach(() => queryMock.mockReset())

  it('refuse tout changement (photos toujours publiques)', async () => {
    queryMock
      .mockResolvedValueOnce({ rows: [{ ...album, is_shared: true }] })
      .mockResolvedValueOnce({ rows: [{ id: 50, user_id: 7 }] })
    const res = fakeRes()
    await voyagesRoutes.setPhotosVisibility(req(7, { photoIds: [3], visibility: 'private' }), res)
    expect(res.status).toHaveBeenCalledWith(400)
    expect(queryMock).toHaveBeenCalledTimes(2)
  })
})
