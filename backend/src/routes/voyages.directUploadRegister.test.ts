import type { Response } from 'express'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AuthRequest } from '../middleware/auth.js'

const queryMock = vi.fn()
vi.mock('../db.js', () => ({ default: { query: (...args: unknown[]) => queryMock(...args), connect: vi.fn() } }))

process.env.R2_PUBLIC_URL = 'https://pub-test.r2.dev'
process.env.R2_BUCKET_NAME = 'bucket'

const { voyagesRoutes } = await import('./voyages.js')

const displayKey = 'photos/voyages/dst/11111111-1111-1111-1111-111111111111.webp'

describe('directUploadRegister', () => {
  beforeEach(() => queryMock.mockReset())

  it('signale une photo déjà enregistrée (lot renvoyé après une réponse perdue)', async () => {
    queryMock
      .mockResolvedValueOnce({ rows: [{ id: 2, user_id: 7, folder: 'dst' }] })
      .mockResolvedValueOnce({ rows: [{ key: displayKey }] })
    const res = { json: vi.fn(), status: vi.fn().mockReturnThis() } as unknown as Response
    const req = { userId: '7', params: { voyageId: '2' }, body: { photos: [{ displayKey, sourceKey: null, name: 'a.jpg', width: 10, height: 10 }] } }
    await voyagesRoutes.directUploadRegister(req as unknown as AuthRequest, res)
    expect(res.status).toHaveBeenCalledWith(422)
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ skipped: [{ name: 'a.jpg', reason: 'déjà enregistrée', displayKey, alreadyRegistered: true }] })
    )
  })
})
