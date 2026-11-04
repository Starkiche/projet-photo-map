import type { Response } from 'express'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AuthRequest } from '../middleware/auth.js'

const queryMock = vi.fn()
vi.mock('../db.js', () => ({ default: { query: (...args: unknown[]) => queryMock(...args) } }))

const { usersRoutes } = await import('./users.js')

const fakeRes = () => ({ json: vi.fn(), status: vi.fn().mockReturnThis() }) as unknown as Response
// Les $n d'une requête et les paramètres envoyés doivent correspondre.
const placeholders = (sql: string) => [...new Set(sql.match(/\$\d+/g) ?? [])].sort()

describe('annuaire des utilisateurs', () => {
  beforeEach(() => {
    queryMock.mockReset()
    queryMock.mockResolvedValue({ rows: [] })
  })

  it('page simple : LIMIT $1 OFFSET $2', async () => {
    await usersRoutes.list({ query: { limit: '24', offset: '48' }, userId: '7' } as unknown as AuthRequest, fakeRes())
    const [sql, params] = queryMock.mock.calls[0]! as [string, unknown[]]
    expect(sql).toContain('LIMIT $1 OFFSET $2')
    expect(params).toEqual([24, 48])
  })

  it('recherche : $1 pour le nom, puis limite et décalage', async () => {
    await usersRoutes.list({ query: { q: 'jul' }, userId: '7' } as unknown as AuthRequest, fakeRes())
    const [sql, params] = queryMock.mock.calls[0]! as [string, unknown[]]
    expect(placeholders(sql)).toEqual(['$1', '$2', '$3'])
    expect(params[0]).toBe('%jul%')
  })

  it('suggestions : ni soi-même ni les comptes déjà suivis, les plus actifs d’abord', async () => {
    await usersRoutes.list({ query: { suggest: '1', limit: '4', q: 'ignorée' }, userId: '7' } as unknown as AuthRequest, fakeRes())
    const [sql, params] = queryMock.mock.calls[0]! as [string, unknown[]]
    expect(sql).toContain('id <> $1 AND id NOT IN (SELECT followed_id FROM follows WHERE follower_id = $1)')
    expect(sql).toContain('ORDER BY (SELECT COUNT(*) FROM voyages v')
    expect(placeholders(sql)).toEqual(['$1', '$2', '$3'])
    expect(params).toEqual([7, 4, 0])
  })
})
