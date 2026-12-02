import type { Response } from 'express'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AuthRequest } from '../middleware/auth.js'

const queryMock = vi.fn()
vi.mock('../db.js', () => ({ default: { query: (...args: unknown[]) => queryMock(...args) } }))
process.env.R2_PUBLIC_URL = 'https://pub-test.r2.dev'

const { addressesRoutes } = await import('./addresses.js')

function fakeRes(): Response {
  const res = { json: vi.fn(), status: vi.fn() }
  res.status.mockReturnValue(res)
  return res as unknown as Response
}

describe('addressesRoutes.getOwners — panneau « Adresses de la communauté »', () => {
  beforeEach(() => {
    queryMock.mockReset()
  })

  it('refuse un visiteur non connecté', async () => {
    const res = fakeRes()
    await addressesRoutes.getOwners({ query: {} } as unknown as AuthRequest, res)
    expect(res.status).toHaveBeenCalledWith(401)
    expect(queryMock).not.toHaveBeenCalled()
  })

  it('exclut le visiteur, trie les comptes suivis en premier et renvoie la carte utilisateur complète', async () => {
    queryMock
      .mockResolvedValueOnce({
        rows: [
          { id: 2, username: 'lea', display_name: 'Léa', avatar_url: null, bio: 'Voyageuse', interests: '[]', count: 3, is_followed: true, top_places: ['Lyon', 'Paris'] },
          { id: 3, username: 'paul', display_name: null, avatar_url: 'https://x/a.webp', bio: null, interests: '[]', count: 12, is_followed: false, top_places: [] }
        ]
      })
      // Compteurs de badges (lib/userSummaries.ts) ; pas de vitrine pour ce panneau.

      .mockResolvedValue({ rows: [] })
    const res = fakeRes()
    await addressesRoutes.getOwners({ query: {}, userId: '7' } as unknown as AuthRequest, res)

    const [sql, params] = queryMock.mock.calls[0]
    expect(sql).toContain('a.user_id <> $1')
    expect(sql).toContain("a.visibility = 'followers'")
    expect(sql).toContain('ORDER BY is_followed DESC, c.count DESC')
    expect(params[0]).toBe(7)

    expect(res.json).toHaveBeenCalledWith([
      expect.objectContaining({ username: 'lea', displayName: 'Léa', bio: 'Voyageuse', featuredPhotos: [], count: 3, isFollowed: true, topPlaces: ['Lyon', 'Paris'] }),
      expect.objectContaining({ username: 'paul', displayName: undefined, avatarUrl: 'https://x/a.webp', featuredPhotos: [], count: 12, isFollowed: false, topPlaces: [] })
    ])
  })
})
