import { describe, expect, it, vi } from 'vitest'

vi.mock('../db.js', () => ({ default: { query: vi.fn() } }))
vi.mock('./storage.js', () => ({ listR2ObjectSizes: vi.fn() }))

const { addressStoredBytes, buildStorageBreakdown, photoStoredBytes, unassignedCategory } = await import('./storageUsage.js')

const sizes = new Map([
  ['photos/voyages/a/1.webp', 300],
  ['photos/voyages/a/originals/1.jpg', 4000],
  ['photos/voyages/a/originals/1-edit.jpg', 3500],
  ['photos/voyages/a/1-orig.webp', 280],
  ['photos/adresses/7/x.webp', 200],
  ['photos/adresses/7/y.webp', 150],
  ['photos/adresses/7/thumb-y.webp', 20],
  ['photos/adresses/70/z.webp', 90]
])

describe('storageUsage', () => {
  it('sums every file of a photo, each key once', () => {
    const row = {
      id: 1,
      publicId: 'photos/voyages/a/1.webp',
      videoKey: null,
      originalPhoto: JSON.stringify({ key: 'photos/voyages/a/1-orig.webp', url: 'u', width: 1, height: 1 }),
      source_key: 'photos/voyages/a/originals/1.jpg',
      edited_key: 'photos/voyages/a/originals/1-edit.jpg'
    }
    expect(photoStoredBytes(row, sizes)).toBe(300 + 4000 + 3500 + 280)
    expect(photoStoredBytes({ ...row, originalPhoto: null, source_key: null, edited_key: null, videoKey: 'photos/voyages/a/1.webp' }, sizes)).toBe(300)
  })

  it('counts a missing file as 0', () => {
    expect(photoStoredBytes({ id: 2, publicId: 'gone', videoKey: null, originalPhoto: null, source_key: null, edited_key: null }, sizes)).toBe(0)
  })

  it('groups address files by address id', () => {
    const byAddress = addressStoredBytes(sizes)
    expect(byAddress.get(7)).toBe(350)
    expect(byAddress.get(70)).toBe(90)
    expect(byAddress.size).toBe(2)
  })

  it('splits the whole bucket between users and nobody, without losing a byte', () => {
    const all = new Map([...sizes, ['photos/voyages/a/grid-1.webp', 10], ['photos/challenges/2026-12-01/1.webp', 40], ['nouveau/x.bin', 5]])
    const photo = {
      id: 1, user_id: 3, publicId: 'photos/voyages/a/1.webp', videoKey: null, originalPhoto: null,
      source_key: 'photos/voyages/a/originals/1.jpg', edited_key: null
    }
    const result = buildStorageBreakdown(all, [photo], [{ id: 7, user_id: 3 }])
    // Même calcul que la jauge de l'utilisateur.
    expect(result.userBytes).toEqual(new Map([[3, photoStoredBytes(photo, all) + addressStoredBytes(all).get(7)!]]))
    // Retouche et original non rattachés, adresse 70 absente de la base.
    expect(result.unassigned.find((c) => c.category === 'orphans')).toEqual({ category: 'orphans', bytes: 3500 + 280 + 90, files: 3 })
    expect(result.unassigned.find((c) => c.category === 'thumbs')?.bytes).toBe(30)
    const sum = [...result.userBytes.values(), ...result.unassigned.map((c) => c.bytes)].reduce((a, b) => a + b, 0)
    expect(sum).toBe(result.totalBytes)
    expect(result.totalBytes).toBe([...all.values()].reduce((a, b) => a + b, 0))
  })

  it('sorts files that belong to nobody by category', () => {
    expect(unassignedCategory('photos/voyages/a/cover-1.webp')).toBe('thumbs')
    expect(unassignedCategory('photos/lieux/4/x.webp')).toBe('places')
    expect(unassignedCategory('photos/avatars/3/x.webp')).toBe('profiles')
    expect(unassignedCategory('trip-tickets/3/x.pdf')).toBe('trips')
    expect(unassignedCategory('photos/help/x.webp')).toBe('site')
    expect(unassignedCategory('nouveau/x.bin')).toBe('other')
  })
})
