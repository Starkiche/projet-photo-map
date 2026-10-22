import { describe, expect, it, vi } from 'vitest'

vi.mock('../db.js', () => ({ default: { query: vi.fn() } }))

const { buildListPreview } = await import('./addressLists.js')

const row = (extra: Record<string, unknown>) => ({
  list_id: 1,
  mainPicSrc: '',
  typeOfAdress: '[]',
  country: 'Italie',
  city: null,
  username: 'martin',
  display_name: null,
  avatar_url: null,
  ...extra
})

describe('buildListPreview', () => {
  it('photos, lieux, types et contributeurs les plus présents', () => {
    const preview = buildListPreview([
      row({ mainPicSrc: 'a.jpg', typeOfAdress: '["Restaurant"]', city: 'Rome' }),
      row({ mainPicSrc: 'b.jpg', typeOfAdress: '["Restaurant","Bar"]', city: 'Rome', username: 'julie' }),
      row({ mainPicSrc: 'a.jpg', typeOfAdress: '["Bar"]', city: ' ' }),
      row({ typeOfAdress: 'invalide', city: 'Florence', username: 'julie' }),
      row({ username: 'leo' })
    ])
    expect(preview.coverPhotos).toEqual(['a.jpg', 'b.jpg'])
    // Ville vide → pays.
    expect(preview.places).toEqual([
      { name: 'Rome', country: 'Italie', count: 2 },
      { name: 'Italie', country: 'Italie', count: 2 }
    ])
    expect(preview.typeCounts).toEqual([
      { type: 'Restaurant', count: 2 },
      { type: 'Bar', count: 2 }
    ])
    expect(preview.contributors.map((c) => c.username)).toEqual(['martin', 'julie', 'leo'])
    expect(preview.contributorCount).toBe(3)
  })

  it('liste vide', () => {
    expect(buildListPreview([])).toEqual({ coverPhotos: [], places: [], typeCounts: [], contributors: [], contributorCount: 0 })
  })
})

describe('addressLists items', async () => {
  const db = (await import('../db.js')).default as unknown as { query: ReturnType<typeof vi.fn> }
  const { addressListsRoutes } = await import('./addressLists.js')
  const res = () => {
    const r = { status: vi.fn(), json: vi.fn() }
    r.status.mockReturnValue(r)
    return r
  }

  it('refuse un lieu déjà ajouté par un autre membre', async () => {
    db.query.mockReset()
    db.query
      .mockResolvedValueOnce({ rows: [{ user_id: 1, contribution_scope: 'everyone' }] })
      .mockResolvedValueOnce({ rows: [{ user_id: 2, title: 'Café Mimo', latitude: 45.76, longitude: 4.83, googleMapsLink: '' }] })
      .mockResolvedValueOnce({ rows: [{ title: 'MIMO', latitude: 45.7601, longitude: 4.8301, googleMapsLink: '', username: 'martin', display_name: 'Martin' }] })
    const r = res()
    await addressListsRoutes.addItem({ userId: '2', params: { id: '2' }, body: { addressId: 9 } } as never, r as never)
    expect(r.status).toHaveBeenCalledWith(409)
    expect(r.json.mock.calls[0]![0]).toMatchObject({ reason: 'duplicate_place' })
    expect(db.query).toHaveBeenCalledTimes(3)
  })

  it("prévient l'auteur quand le créateur de la liste retire son adresse", async () => {
    db.query.mockReset()
    db.query.mockResolvedValueOnce({ rows: [{ added_by: 2, list_owner: 1, address_title: 'MIMO' }] }).mockResolvedValue({ rows: [] })
    const r = res()
    await addressListsRoutes.removeItem({ userId: '1', params: { id: '2', itemId: '5' } } as never, r as never)
    const insert = db.query.mock.calls.find((c) => String(c[0]).includes('INSERT INTO notifications'))
    expect(insert![1]).toEqual([2, 1, 'address_list_item_removed', 'list', 2, JSON.stringify({ addressTitle: 'MIMO' })])
  })
})
