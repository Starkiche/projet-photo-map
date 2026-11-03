import type { NextFunction, Response } from 'express'
import jwt from 'jsonwebtoken'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const queryMock = vi.fn()
vi.mock('../db.js', () => ({ default: { query: (...args: unknown[]) => queryMock(...args) } }))

process.env.JWT_SECRET = 'test-secret'
const { bumpTokenVersion, forgetSession, generateToken, requireAdmin, verifyToken } = await import('./auth.js')
type AuthRequest = import('./auth.js').AuthRequest

const fakeRes = () => ({ status: vi.fn().mockReturnThis(), json: vi.fn() }) as unknown as Response
const reqWith = (token: string) => ({ headers: { authorization: `Bearer ${token}` } }) as unknown as AuthRequest
const userRow = (overrides: Record<string, unknown> = {}) => ({
  rows: [{ username: 'alice', is_admin: false, token_version: 0, ...overrides }]
})

describe('verifyToken', () => {
  beforeEach(() => {
    queryMock.mockReset()
    forgetSession('7')
  })

  it('accepts a valid token whose session number matches the database', async () => {
    queryMock.mockResolvedValue(userRow({ token_version: 2 }))
    const req = reqWith(generateToken('7', 'alice', false, 2))
    const next = vi.fn() as NextFunction
    await verifyToken(req, fakeRes(), next)
    expect(next).toHaveBeenCalled()
    expect(req.userId).toBe('7')
  })

  it('rejects a token issued before a password change', async () => {
    queryMock.mockResolvedValue(userRow({ token_version: 3 }))
    const res = fakeRes()
    const next = vi.fn() as NextFunction
    await verifyToken(reqWith(generateToken('7', 'alice', false, 2)), res, next)
    expect(next).not.toHaveBeenCalled()
    expect(res.status).toHaveBeenCalledWith(401)
  })

  it('rejects the token of a deleted account', async () => {
    queryMock.mockResolvedValue({ rows: [] })
    const res = fakeRes()
    await verifyToken(reqWith(generateToken('7', 'alice', false)), res, vi.fn())
    expect(res.status).toHaveBeenCalledWith(401)
  })

  it('accepts tokens issued before session numbers existed (no tv = 0)', async () => {
    queryMock.mockResolvedValue(userRow())
    const legacy = jwt.sign({ userId: '7', username: 'alice', isAdmin: false }, 'test-secret')
    const next = vi.fn() as NextFunction
    await verifyToken(reqWith(legacy), fakeRes(), next)
    expect(next).toHaveBeenCalled()
  })

  it('takes the admin status from the database, not from the token', async () => {
    // Jeton émis quand le compte était admin, droits retirés depuis en base.
    queryMock.mockResolvedValue(userRow({ is_admin: false }))
    const res = fakeRes()
    const next = vi.fn() as NextFunction
    requireAdmin(reqWith(generateToken('7', 'alice', true)), res, next)
    await vi.waitFor(() => expect(res.status).toHaveBeenCalledWith(403))
    expect(next).not.toHaveBeenCalled()
  })

  it('rejects a token signed with another secret', async () => {
    const forged = jwt.sign({ userId: '7', username: 'alice', isAdmin: true }, 'not-the-secret')
    const res = fakeRes()
    await verifyToken(reqWith(forged), res, vi.fn())
    expect(res.status).toHaveBeenCalledWith(401)
    expect(queryMock).not.toHaveBeenCalled()
  })

  it('bumpTokenVersion cuts open sessions immediately (cache cleared)', async () => {
    queryMock.mockResolvedValueOnce(userRow({ token_version: 0 }))
    const token = generateToken('7', 'alice', false, 0)
    const next = vi.fn() as NextFunction
    await verifyToken(reqWith(token), fakeRes(), next)
    expect(next).toHaveBeenCalledTimes(1)

    queryMock.mockResolvedValueOnce({ rows: [{ token_version: 1 }] }) // UPDATE … RETURNING
    expect(await bumpTokenVersion(7)).toBe(1)

    queryMock.mockResolvedValueOnce(userRow({ token_version: 1 }))
    const res = fakeRes()
    await verifyToken(reqWith(token), res, next)
    expect(res.status).toHaveBeenCalledWith(401)
    expect(next).toHaveBeenCalledTimes(1)
  })
})
