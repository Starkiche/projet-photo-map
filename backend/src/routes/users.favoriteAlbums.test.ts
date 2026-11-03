import type { Response } from 'express'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AuthRequest } from '../middleware/auth.js'

const queryMock = vi.fn()
const clientQueryMock = vi.fn()
const releaseMock = vi.fn()
vi.mock('../db.js', () => ({
  default: {
    query: (...args: unknown[]) => queryMock(...args),
    connect: async () => ({ query: (...args: unknown[]) => clientQueryMock(...args), release: releaseMock })
  }
}))

const { usersRoutes } = await import('./users.js')

function fakeRes(): Response {
  return { json: vi.fn(), status: vi.fn().mockReturnThis() } as unknown as Response
}

const req = (body: Record<string, unknown>) => ({ userId: '7', isAdmin: false, params: {}, body }) as unknown as AuthRequest

describe('setFavoriteAlbums', () => {
  beforeEach(() => {
    queryMock.mockReset()
    clientQueryMock.mockReset()
    clientQueryMock.mockResolvedValue({ rows: [] })
    releaseMock.mockClear()
  })

  it('pins the albums in the given order after clearing the previous selection', async () => {
    queryMock.mockResolvedValue({ rows: [{ id: 12 }, { id: 4 }] })
    const res = fakeRes()
    await usersRoutes.setFavoriteAlbums(req({ ids: [12, 4] }), res)

    const statements = clientQueryMock.mock.calls.map(([sql, params]) => [String(sql), params])
    expect(statements[0]![0]).toBe('BEGIN')
    expect(statements[1]![0]).toContain('favorite_order = NULL')
    expect(statements[2]![1]).toEqual([0, 12, 7])
    expect(statements[3]![1]).toEqual([1, 4, 7])
    expect(statements[4]![0]).toBe('COMMIT')
    expect(res.json).toHaveBeenCalledWith({ ids: [12, 4] })
    expect(releaseMock).toHaveBeenCalled()
  })

  it('refuses more than 3 albums', async () => {
    const res = fakeRes()
    await usersRoutes.setFavoriteAlbums(req({ ids: [1, 2, 3, 4] }), res)
    expect(res.status).toHaveBeenCalledWith(400)
    expect(queryMock).not.toHaveBeenCalled()
  })

  it('refuses duplicates', async () => {
    const res = fakeRes()
    await usersRoutes.setFavoriteAlbums(req({ ids: [5, 5] }), res)
    expect(res.status).toHaveBeenCalledWith(400)
  })

  it("refuses someone else's album", async () => {
    // Un seul des deux albums appartient au compte connecté.
    queryMock.mockResolvedValue({ rows: [{ id: 12 }] })
    const res = fakeRes()
    await usersRoutes.setFavoriteAlbums(req({ ids: [12, 99] }), res)
    expect(res.status).toHaveBeenCalledWith(403)
    expect(clientQueryMock).not.toHaveBeenCalled()
  })

  it('accepts an empty selection (no favorite album)', async () => {
    queryMock.mockResolvedValue({ rows: [] })
    const res = fakeRes()
    await usersRoutes.setFavoriteAlbums(req({ ids: [] }), res)
    expect(res.json).toHaveBeenCalledWith({ ids: [] })
  })
})
