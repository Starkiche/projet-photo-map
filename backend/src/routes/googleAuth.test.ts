import type { Response } from 'express'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AuthRequest } from '../middleware/auth.js'

process.env.JWT_SECRET = 'test-secret'
process.env.GOOGLE_CLIENT_ID = 'client-123'

// Google : jeton « good-… » valide (email vérifié), « unverified » sans email vérifié, le reste refusé.
const verifyIdToken = vi.fn(async ({ idToken, audience }: { idToken: string; audience: string }) => {
  if (audience !== 'client-123') throw new Error('wrong audience')
  if (idToken === 'unverified') return { getPayload: () => ({ sub: 'g-2', email: 'x@gmail.com', email_verified: false }) }
  if (!idToken.startsWith('good')) throw new Error('bad signature')
  return {
    getPayload: () => ({ sub: 'g-1', email: 'Jean.Dupont@gmail.com', email_verified: true, given_name: 'Jean', family_name: 'Dupont' })
  }
})
vi.mock('google-auth-library', () => ({ OAuth2Client: class { verifyIdToken = verifyIdToken } }))

const queryMock = vi.fn()
vi.mock('../db.js', () => ({ default: { query: (...args: unknown[]) => queryMock(...args) } }))
const notifyMock = vi.fn()
vi.mock('../lib/sharedAlbums.js', () => ({ notify: (...args: unknown[]) => notifyMock(...args) }))

const settings = { registrationsEnabled: true, approvalRequired: false }
vi.mock('./auth.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./auth.js')>()),
  isRegistrationsEnabled: async () => settings.registrationsEnabled,
  isApprovalRequired: async () => settings.approvalRequired,
  isUsernameOrEmailTaken: async () => null
}))

const { googleAuthRoutes } = await import('./googleAuth.js')

const fakeRes = () => ({ status: vi.fn().mockReturnThis(), json: vi.fn() }) as unknown as Response & { json: ReturnType<typeof vi.fn> }
const req = (body: Record<string, unknown>) => ({ body }) as unknown as AuthRequest
const sqlCalls = () => queryMock.mock.calls.map(([sql]) => String(sql))

// Réponses SQL selon la requête (les autres : aucune ligne).
const respond = (handlers: [RegExp, unknown[]][]) =>
  queryMock.mockImplementation(async (sql: string) => {
    const match = handlers.find(([pattern]) => pattern.test(sql))
    return { rows: match ? match[1] : [] }
  })

describe('POST /api/auth/google', () => {
  beforeEach(() => {
    queryMock.mockReset()
    notifyMock.mockReset()
    settings.registrationsEnabled = true
    settings.approvalRequired = false
  })

  it('rejects an invalid Google token', async () => {
    const res = fakeRes()
    await googleAuthRoutes.login(req({ credential: 'forged' }), res)
    expect(res.status).toHaveBeenCalledWith(401)
    expect(queryMock).not.toHaveBeenCalled()
  })

  it('rejects an email Google has not verified', async () => {
    const res = fakeRes()
    await googleAuthRoutes.login(req({ credential: 'unverified' }), res)
    expect(res.status).toHaveBeenCalledWith(401)
  })

  it('signs in the account already linked to this Google account', async () => {
    respond([[/WHERE google_id = \$1/, [{ id: 5, username: 'jean', is_admin: false, token_version: 0 }]]])
    const res = fakeRes()
    await googleAuthRoutes.login(req({ credential: 'good' }), res)
    expect(res.json.mock.calls[0]![0]).toMatchObject({ user: { id: 5, username: 'jean' } })
    expect(res.json.mock.calls[0]![0].token).toEqual(expect.any(String))
  })

  it('links an existing account with the same (verified) email, then signs in', async () => {
    respond([[/UPDATE users SET google_id/, [{ id: 9, username: 'jd', is_admin: false, token_version: 2 }]]])
    const res = fakeRes()
    await googleAuthRoutes.login(req({ credential: 'good' }), res)
    const link = queryMock.mock.calls.find(([sql]) => /UPDATE users SET google_id/.test(String(sql)))!
    expect(link[1]).toEqual(['g-1', 'jean.dupont@gmail.com'])
    expect(res.json.mock.calls[0]![0]).toMatchObject({ user: { id: 9 } })
  })

  it('asks a new user for a username, with a suggestion from the email', async () => {
    respond([])
    const res = fakeRes()
    await googleAuthRoutes.login(req({ credential: 'good' }), res)
    expect(res.json.mock.calls[0]![0]).toMatchObject({
      needsProfile: true,
      email: 'jean.dupont@gmail.com',
      firstName: 'Jean',
      lastName: 'Dupont',
      suggestedUsername: 'jeandupont'
    })
  })

  it('answers 503 when the server has no Google client ID (instead of hanging)', async () => {
    const saved = process.env.GOOGLE_CLIENT_ID
    delete process.env.GOOGLE_CLIENT_ID
    const res = fakeRes()
    await googleAuthRoutes.login(req({ credential: 'good' }), res)
    process.env.GOOGLE_CLIENT_ID = saved
    expect(res.status).toHaveBeenCalledWith(503)
    expect(res.json.mock.calls[0]![0]).toMatchObject({ reason: 'google_not_configured' })
  })

  it('answers 500 when the database fails (instead of hanging)', async () => {
    queryMock.mockRejectedValue(new Error('connection lost'))
    const res = fakeRes()
    await googleAuthRoutes.login(req({ credential: 'good' }), res)
    expect(res.status).toHaveBeenCalledWith(500)
    expect(res.json.mock.calls[0]![0]).toMatchObject({ reason: 'google_failed' })
  })

  it('refuses new sign-ups when registrations are closed', async () => {
    respond([])
    settings.registrationsEnabled = false
    const res = fakeRes()
    await googleAuthRoutes.login(req({ credential: 'good' }), res)
    expect(res.status).toHaveBeenCalledWith(403)
  })
})

describe('POST /api/auth/google/register', () => {
  beforeEach(() => {
    queryMock.mockReset()
    notifyMock.mockReset()
    settings.registrationsEnabled = true
    settings.approvalRequired = false
  })

  const signupToken = async () => {
    respond([])
    const res = fakeRes()
    await googleAuthRoutes.login(req({ credential: 'good' }), res)
    queryMock.mockReset()
    return res.json.mock.calls[0]![0].signupToken as string
  }

  it('creates a password-less account linked to Google and signs it in', async () => {
    const token = await signupToken()
    respond([[/INSERT INTO users/, [{ id: 42, username: 'jeand', is_admin: false, token_version: 0 }]]])
    const res = fakeRes()
    await googleAuthRoutes.register(req({ signupToken: token, username: 'jeand', acceptCgu: true }), res)
    expect(res.status).toHaveBeenCalledWith(201)
    const insert = queryMock.mock.calls.find(([sql]) => /INSERT INTO users/.test(String(sql)))!
    expect(String(insert[0])).toContain('NULL, $5') // pas de mot de passe, google_id = $5
    expect(insert[1]).toEqual(['jeand', 'jean.dupont@gmail.com', 'Jean', 'Dupont', 'g-1'])
    expect(res.json.mock.calls[0]![0]).toMatchObject({ user: { id: 42 } })
  })

  it('files a pending request when registrations need approval', async () => {
    const token = await signupToken()
    settings.approvalRequired = true
    respond([[/FROM users WHERE is_admin = TRUE/, [{ id: 1 }]]])
    const res = fakeRes()
    await googleAuthRoutes.register(req({ signupToken: token, username: 'jeand', acceptCgu: true }), res)
    expect(res.json.mock.calls[0]![0]).toEqual({ awaitingApproval: true, email: 'jean.dupont@gmail.com' })
    expect(sqlCalls().some((sql) => /INSERT INTO pending_registrations/.test(sql))).toBe(true)
    expect(sqlCalls().some((sql) => /INSERT INTO users/.test(sql))).toBe(false)
    expect(notifyMock).toHaveBeenCalledWith(expect.objectContaining({ recipientId: 1, type: 'registration_request' }))
  })

  it('does not notify the admins again when the same person retries while waiting', async () => {
    const token = await signupToken()
    settings.approvalRequired = true
    queryMock.mockImplementation(async (sql: string) => {
      if (/DELETE FROM pending_registrations WHERE lower\(email\)/.test(sql)) return { rows: [], rowCount: 1 }
      if (/FROM users WHERE is_admin = TRUE/.test(sql)) return { rows: [{ id: 1 }] }
      return { rows: [] }
    })
    const res = fakeRes()
    await googleAuthRoutes.register(req({ signupToken: token, username: 'jeand', acceptCgu: true }), res)
    expect(res.json.mock.calls[0]![0]).toEqual({ awaitingApproval: true, email: 'jean.dupont@gmail.com' })
    expect(notifyMock).not.toHaveBeenCalled()
  })

  it('requires the terms of use and a valid username', async () => {
    const token = await signupToken()
    const noCgu = fakeRes()
    await googleAuthRoutes.register(req({ signupToken: token, username: 'jeand', acceptCgu: false }), noCgu)
    expect(noCgu.status).toHaveBeenCalledWith(400)
    const badName = fakeRes()
    await googleAuthRoutes.register(req({ signupToken: token, username: 'a b', acceptCgu: true }), badName)
    expect(badName.status).toHaveBeenCalledWith(400)
  })

  it('rejects a forged sign-up token', async () => {
    const res = fakeRes()
    await googleAuthRoutes.register(req({ signupToken: 'nope', username: 'jeand', acceptCgu: true }), res)
    expect(res.status).toHaveBeenCalledWith(401)
  })
})
