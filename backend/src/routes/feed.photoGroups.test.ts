import type { Response } from 'express'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AuthRequest } from '../middleware/auth.js'

const queryMock = vi.fn()
vi.mock('../db.js', () => ({ default: { query: (...args: unknown[]) => queryMock(...args) } }))

const { feedRoutes, feedPhotoPost, FEED_PHOTO_GROUP_GAP_HOURS } = await import('./feed.js')

const photo = (id: number, at: string) => ({
  id,
  photo_id: id,
  voyage_folder: 'album',
  title: `Photo ${id}`,
  url: `u${id}`,
  thumb: `t${id}`,
  full: `f${id}`,
  tags: [],
  displayedOnHomePageAt: at,
  owner_username: 'alice',
  owner_display_name: null,
  owner_avatar_url: null
})

describe('fil d’actualité : photos à la une regroupées', () => {
  beforeEach(() => queryMock.mockReset())

  it('regroupe par personne, avec un écart maximal entre deux ajouts', async () => {
    queryMock.mockResolvedValue({ rows: [{ total: '0' }] })
    await feedRoutes.getFeed({ query: { type: 'photos' }, userId: '7' } as unknown as AuthRequest, { json: vi.fn(), status: vi.fn().mockReturnThis() } as unknown as Response)
    const [sql] = queryMock.mock.calls[0]! as [string]
    expect(sql).toContain('PARTITION BY p.user_id')
    expect(sql).toContain(`INTERVAL '${FEED_PHOTO_GROUP_GAP_HOURS} hours'`)
    expect(sql).toContain('GROUP BY g.user_id, g.grp')
  })

  it('une publication de plusieurs photos : la 1re en tête, datée du dernier ajout', () => {
    const byId = new Map(
      [photo(1, '2026-12-11T10:00:00Z'), photo(2, '2026-12-11T10:40:00Z')].map((r) => [r.id, { ...r, id: r.photo_id, dbId: r.id, ownerUsername: 'alice', folder: 'album' }])
    )
    // Forme de rowToFeedPhoto, suffisante ici.
    const post = feedPhotoPost({ ref_id: 1, group_ids: [1, 2], sort_ts: '' }, byId as never)
    expect(post?.dbId).toBe(1)
    expect(post?.displayedOnHomePageAt).toBe('2026-12-11T10:40:00Z')
    expect(post?.groupPhotos?.map((p) => p.dbId)).toEqual([1, 2])
  })

  it('une seule photo (ou les autres disparues) : pas de groupPhotos', () => {
    const byId = new Map([[1, { dbId: 1, displayedOnHomePageAt: 'x' }]])
    const post = feedPhotoPost({ ref_id: 1, group_ids: [1, 9], sort_ts: '' }, byId as never)
    expect(post?.dbId).toBe(1)
    expect(post && 'groupPhotos' in post).toBe(false)
    expect(feedPhotoPost({ ref_id: 9, group_ids: [9], sort_ts: '' }, byId as never)).toBeNull()
  })
})
