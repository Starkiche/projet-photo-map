import { describe, expect, it, vi } from 'vitest'

vi.mock('../db.js', () => ({ default: { query: vi.fn() } }))
vi.mock('./storage.js', () => ({ listR2ObjectSizes: vi.fn() }))

const { addressStoredBytes, photoStoredBytes } = await import('./storageUsage.js')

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
})
