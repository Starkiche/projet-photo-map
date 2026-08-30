import type { Response } from 'express'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AuthRequest } from '../middleware/auth.js'

const queryMock = vi.fn()
const clientQueryMock = vi.fn().mockResolvedValue({ rows: [] })
const connectMock = vi.fn().mockResolvedValue({ query: clientQueryMock, release: vi.fn() })
vi.mock('../db.js', () => ({ default: { query: (...args: unknown[]) => queryMock(...args), connect: () => connectMock() } }))
vi.mock('fs', () => ({ default: { existsSync: () => false, rmSync: vi.fn() } }))

process.env.R2_PUBLIC_URL = 'https://pub-test.r2.dev'

const { voyagesRoutes } = await import('./voyages.js')

function fakeRes(): Response {
  return { json: vi.fn(), status: vi.fn().mockReturnThis() } as unknown as Response
}

// Album appartenant à user_id 1. Un admin (userId 2, isAdmin true) qui n'est pas le propriétaire :
// doit pouvoir SUPPRIMER l'album (canMutate, modération) mais pas MODIFIER ses infos (isOwner,
// réservé au propriétaire) — cf. discussion produit sur la portée du bypass admin.
const adminNonOwnerReq = { userId: '2', isAdmin: true, params: { id: '42' }, body: {} } as unknown as AuthRequest
const voyageRow = { id: 42, user_id: 1, folder: 'test-folder', notes: null }

describe('admin scope: edit vs delete on voyages', () => {
  beforeEach(() => {
    queryMock.mockReset()
    clientQueryMock.mockClear()
    connectMock.mockClear()
  })

  it('modifyVoyageInDataVoyages rejects an admin who does not own the album (403)', async () => {
    queryMock.mockResolvedValueOnce({ rows: [voyageRow] })
    const res = fakeRes()

    await voyagesRoutes.modifyVoyageInDataVoyages(adminNonOwnerReq, res)

    expect(res.status).toHaveBeenCalledWith(403)
    expect(queryMock).toHaveBeenCalledTimes(1) // never reached the UPDATE
  })

  it('deleteVoyage allows an admin who does not own the album (moderation)', async () => {
    queryMock
      .mockResolvedValueOnce({ rows: [voyageRow] }) // SELECT voyage
      .mockResolvedValueOnce({ rows: [] }) // SELECT photos publicId (none)
    const res = fakeRes()

    await voyagesRoutes.deleteVoyage(adminNonOwnerReq, res)

    expect(res.status).not.toHaveBeenCalledWith(403)
    expect(connectMock).toHaveBeenCalledTimes(1) // proceeded to the delete transaction
    expect(res.json).toHaveBeenCalledWith({ success: true, message: 'Voyage deleted successfully' })
  })
})
