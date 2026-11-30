import type { Response } from 'express'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AuthRequest } from '../middleware/auth.js'

const queryMock = vi.fn()
vi.mock('../db.js', () => ({ default: { query: (...args: unknown[]) => queryMock(...args) } }))

const { feedRoutes, parseFeedFilters } = await import('./feed.js')

const fakeRes = () => ({ json: vi.fn(), status: vi.fn().mockReturnThis() }) as unknown as Response
// Les $n d'une requête et le nombre de paramètres envoyés doivent correspondre.
const placeholders = (sql: string) => [...new Set(sql.match(/\$\d+/g) ?? [])].sort()

describe('fil d’actualité : filtres', () => {
  beforeEach(() => {
    queryMock.mockReset()
    queryMock.mockResolvedValue({ rows: [{ total: '0' }] })
  })

  it('lit les filtres (tout par défaut, valeur inconnue ignorée)', () => {
    expect(parseFeedFilters({})).toEqual({ type: 'all', following: false })
    expect(parseFeedFilters({ type: 'albums', following: '1' })).toEqual({ type: 'albums', following: true })
    expect(parseFeedFilters({ type: 'photos' })).toEqual({ type: 'photos', following: false })
    expect(parseFeedFilters({ type: 'DROP', following: 'oui' })).toEqual({ type: 'all', following: false })
  })

  it('albums seuls, de mes abonnements : pas de photos, comptes suivis, paramètres cohérents', async () => {
    const req = { query: { type: 'albums', following: '1', limit: '10' }, userId: '7' } as unknown as AuthRequest
    await feedRoutes.getFeed(req, fakeRes())
    const [countSql, countParams] = queryMock.mock.calls[0]! as [string, unknown[]]
    expect(countSql).toContain('FROM voyages v')
    expect(countSql).not.toContain('FROM photos p')
    expect(countSql).toContain('v.user_id IN (SELECT followed_id FROM follows WHERE follower_id = $1)')
    expect(placeholders(countSql)).toEqual(['$1'])
    expect(countParams).toEqual([7])
    const [pageSql, pageParams] = queryMock.mock.calls[1]! as [string, unknown[]]
    expect(placeholders(pageSql)).toEqual(['$1', '$2', '$3'])
    expect(pageParams).toEqual([7, 10, 0])
  })

  it('photos seules : pas d’albums ; sans filtre : les deux', async () => {
    await feedRoutes.getFeed({ query: { type: 'photos' }, userId: '7' } as unknown as AuthRequest, fakeRes())
    const [photosSql] = queryMock.mock.calls[0]! as [string]
    expect(photosSql).toContain('FROM photos p')
    expect(photosSql).not.toContain("'album'::text")
    expect(photosSql).not.toContain('follows WHERE follower_id = $1)')

    queryMock.mockClear()
    await feedRoutes.getFeed({ query: {}, userId: '7' } as unknown as AuthRequest, fakeRes())
    const [allSql] = queryMock.mock.calls[0]! as [string]
    expect(allSql).toContain("'album'::text")
    expect(allSql).toContain("'photo'::text")
    expect(allSql).toContain('UNION ALL')
  })

  // Bug du 2026-11-30 (500 sur /api/feed?type=photos) : le visiteur était envoyé en $1 alors que la
  // requête des photos publiques ne le cite pas.
  it('photos seules : autant de paramètres envoyés que de $n dans la requête', async () => {
    await feedRoutes.getFeed({ query: { type: 'photos', limit: '10' }, userId: '7' } as unknown as AuthRequest, fakeRes())
    const [countSql, countParams] = queryMock.mock.calls[0]! as [string, unknown[]]
    expect(placeholders(countSql)).toEqual([])
    expect(countParams).toEqual([])
    const [pageSql, pageParams] = queryMock.mock.calls[1]! as [string, unknown[]]
    expect(placeholders(pageSql)).toEqual(['$1', '$2'])
    expect(pageParams).toEqual([10, 0])

    queryMock.mockClear()
    await feedRoutes.getFeed({ query: { type: 'photos', following: '1', limit: '10' }, userId: '7' } as unknown as AuthRequest, fakeRes())
    const [followSql, followParams] = queryMock.mock.calls[0]! as [string, unknown[]]
    expect(placeholders(followSql)).toEqual(['$1'])
    expect(followParams).toEqual([7])
  })

  it('tout ou albums seuls : le visiteur reste en $1', async () => {
    for (const type of [undefined, 'albums']) {
      queryMock.mockClear()
      await feedRoutes.getFeed({ query: { type, limit: '10' }, userId: '7' } as unknown as AuthRequest, fakeRes())
      const [countSql, countParams] = queryMock.mock.calls[0]! as [string, unknown[]]
      expect(placeholders(countSql)).toEqual(['$1'])
      expect(countParams).toEqual([7])
      const [, pageParams] = queryMock.mock.calls[1]! as [string, unknown[]]
      expect(pageParams).toEqual([7, 10, 0])
    }
  })
})
