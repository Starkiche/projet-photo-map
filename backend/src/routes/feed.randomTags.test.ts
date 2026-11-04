import type { Response } from 'express'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AuthRequest } from '../middleware/auth.js'

const queryMock = vi.fn()
vi.mock('../db.js', () => ({ default: { query: (...args: unknown[]) => queryMock(...args) } }))

const { feedRoutes, parseTagQuery } = await import('./feed.js')

function fakeRes(): Response {
  return { json: vi.fn(), status: vi.fn().mockReturnThis() } as unknown as Response
}

describe('parseTagQuery', () => {
  it('normalise les tags et lit la graine du tirage', () => {
    expect(parseTagQuery({ tags: ' Mer, mer ,Montagne' })).toEqual({ tags: ['mer', 'montagne'], randomSeed: null })
    expect(parseTagQuery({ random: '1', seed: 'ab12' })).toEqual({ tags: [], randomSeed: 'ab12' })
    // Graine invalide (injection, trop longue) : graine fixe par défaut.
    expect(parseTagQuery({ random: '1', seed: "x'; DROP TABLE photos;--" }).randomSeed).toBe('photomap')
    expect(parseTagQuery({ random: '1', seed: 'a'.repeat(40) }).randomSeed).toBe('photomap')
    expect(parseTagQuery({ seed: 'ab12' }).randomSeed).toBeNull()
  })
})

describe('feedRoutes.getByTag — tirage au hasard sans tag', () => {
  beforeEach(() => {
    queryMock.mockReset()
    queryMock.mockResolvedValue({ rows: [] })
  })

  it('sans tag ni tirage : aucune requête', async () => {
    const res = fakeRes()
    await feedRoutes.getByTag({ query: {} } as unknown as AuthRequest, res)
    expect(queryMock).not.toHaveBeenCalled()
    expect(res.json).toHaveBeenCalledWith({ photos: [], total: 0 })
  })

  it('photos taguées publiques, ordre tiré de la graine, placeholders cohérents', async () => {
    await feedRoutes.getByTag({ query: { random: '1', seed: 'k9', limit: '15', offset: '30' } } as unknown as AuthRequest, fakeRes())
    expect(queryMock).toHaveBeenCalledTimes(1)
    const [sql, params] = queryMock.mock.calls[0]
    expect(sql).toContain("p.tags <> '[]'::jsonb")
    expect(sql).toContain('md5(p.id::text || $1)')
    expect(sql).toContain('LIMIT $2 OFFSET $3')
    expect(params).toEqual(['k9', 15, 30])
  })

  it('avec des tags : la recherche par tags garde la priorité', async () => {
    await feedRoutes.getByTag({ query: { tags: 'mer', random: '1', seed: 'k9' } } as unknown as AuthRequest, fakeRes())
    const [sql] = queryMock.mock.calls[0]
    expect(sql).toContain('p.tags @>')
    expect(sql).not.toContain('md5(')
  })
})
