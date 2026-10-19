import type { Response } from 'express'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AuthRequest } from '../middleware/auth.js'

const queryMock = vi.fn()
vi.mock('../db.js', () => ({ default: { query: (...args: unknown[]) => queryMock(...args) } }))
const retireMock = vi.fn()
const restoreMock = vi.fn()
vi.mock('../lib/challengePhotos.js', () => ({
  retireChallengePhotos: (...args: unknown[]) => retireMock(...args),
  restoreChallengePhotos: (...args: unknown[]) => restoreMock(...args)
}))

const { usersRoutes } = await import('./users.js')

function fakeRes(): Response {
  return { json: vi.fn(), status: vi.fn().mockReturnThis() } as unknown as Response
}

const req = (body: Record<string, unknown>) => ({ userId: '7', isAdmin: false, params: {}, body }) as unknown as AuthRequest

describe('updateMe', () => {
  beforeEach(() => {
    queryMock.mockReset()
    queryMock.mockResolvedValue({ rows: [{ display_name: null, bio: null, interests: '[]', is_private: true }] })
    retireMock.mockClear()
    restoreMock.mockClear()
  })

  // Régression : les placeholders SQL ($1, $2…) avaient perdu leur "$" (500, type boolean vs integer).
  it('uses numbered placeholders for each field and for the user id', async () => {
    const res = fakeRes()
    await usersRoutes.updateMe(req({ isPrivate: true, challengeOptOut: false }), res)

    const [sql, params] = queryMock.mock.calls[0]!
    expect(sql).toContain('is_private = $1')
    expect(sql).toContain('challenge_opt_out = $2')
    expect(sql).toContain('WHERE id = $3')
    expect(params).toEqual([true, false, '7'])
    expect(restoreMock).toHaveBeenCalledWith({ ownerId: 7 })
    expect(res.status).not.toHaveBeenCalled()
  })

  it('opting out of the challenge retires the user photos', async () => {
    await usersRoutes.updateMe(req({ challengeOptOut: true }), fakeRes())
    expect(queryMock.mock.calls[0]![0]).toContain('challenge_opt_out = $1')
    expect(retireMock).toHaveBeenCalledWith({ ownerId: 7 })
  })
})
