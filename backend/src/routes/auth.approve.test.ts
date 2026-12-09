import type { Response } from 'express'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AuthRequest } from '../middleware/auth.js'

process.env.JWT_SECRET = 'test-secret'

// Base simulée : une seule demande en attente (id 12), aucun compte existant.
const pending = {
  id: 12,
  email: 'martin@example.com',
  first_name: 'Martin',
  last_name: 'C',
  username: 'starki',
  approved_at: null,
  expires_at: new Date(Date.now() + 86_400_000).toISOString()
}
const queryMock = vi.fn(async (sql: string, params: unknown[] = []) => {
  if (/SELECT \* FROM pending_registrations WHERE id = \$1/.test(sql)) return { rows: [pending] }
  if (/FROM users WHERE lower\(username\)/.test(sql)) return { rows: [] }
  // Demandes en attente qui portent ce pseudo / cet email, hors demande exclue (id <> $3).
  if (/FROM pending_registrations\s+WHERE expires_at > NOW\(\)/.test(sql)) {
    const excluded = /id <> \$3/.test(sql) ? params[2] : undefined
    return { rows: excluded === pending.id ? [] : [pending] }
  }
  return { rows: [], rowCount: 0 }
})
vi.mock('../db.js', () => ({ default: { query: (sql: string, params?: unknown[]) => queryMock(sql, params) } }))
const sendConfirmationEmail = vi.fn()
vi.mock('../lib/email.js', () => ({ sendConfirmationEmail: (...a: unknown[]) => sendConfirmationEmail(...a), sendPasswordResetEmail: vi.fn() }))
vi.mock('../lib/sharedAlbums.js', () => ({ notify: vi.fn() }))

const { authRoutes } = await import('./auth.js')

const fakeRes = () => ({ status: vi.fn().mockReturnThis(), json: vi.fn() }) as unknown as Response & { json: ReturnType<typeof vi.fn> }

describe('adminApproveRegistrationRequest', () => {
  beforeEach(() => {
    queryMock.mockClear()
    sendConfirmationEmail.mockClear()
  })

  // Régression : la demande validée se trouvait elle-même parmi les demandes en attente → « nom
  // d'utilisateur déjà pris », et la demande était supprimée.
  it('approves a request without counting the request itself as a conflict', async () => {
    const res = fakeRes()
    await authRoutes.adminApproveRegistrationRequest({ params: { id: '12' } } as unknown as AuthRequest, res)
    expect(res.status).not.toHaveBeenCalled()
    expect(res.json).toHaveBeenCalledWith({ success: true, email: 'martin@example.com' })
    expect(sendConfirmationEmail).toHaveBeenCalledWith('martin@example.com', 'Martin', expect.stringContaining('/confirmation-email?token='))
    expect(queryMock.mock.calls.some(([sql]) => /DELETE FROM pending_registrations WHERE id = \$1/.test(String(sql)))).toBe(false)
  })
})
