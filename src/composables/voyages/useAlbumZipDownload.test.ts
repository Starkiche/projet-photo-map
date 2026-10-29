import { describe, expect, it } from 'vitest'
import { PART_MAX_BYTES, splitIntoParts, zipEntryNames } from './useAlbumZipDownload'

const MB = 1024 * 1024
const file = (name: string, sizeMb: number | null) => ({ name, size: sizeMb === null ? null : sizeMb * MB, url: `https://r2/${name}` })

describe('useAlbumZipDownload helpers', () => {
  it('keeps a small album in a single part', () => {
    const files = [file('a.jpg', 4), file('b.jpg', 5)]
    expect(splitIntoParts(files)).toEqual([files])
  })

  it('splits into parts of at most 300 MB, in album order', () => {
    const files = Array.from({ length: 100 }, (_, i) => file(`${i}.jpg`, 7))
    const parts = splitIntoParts(files)
    expect(parts.length).toBe(3)
    expect(parts.flat()).toEqual(files)
    for (const part of parts) expect(part.reduce((sum, f) => sum + f.size!, 0)).toBeLessThanOrEqual(PART_MAX_BYTES)
  })

  it('gives an oversized photo its own part', () => {
    const parts = splitIntoParts([file('a.jpg', 10), file('huge.tif', 400), file('b.jpg', 10)])
    expect(parts.map((p) => p.map((f) => f.name))).toEqual([['a.jpg'], ['huge.tif'], ['b.jpg']])
  })

  it('counts an edited version of unknown size with an estimate', () => {
    const parts = splitIntoParts(Array.from({ length: 40 }, (_, i) => file(`${i}.jpg`, null)))
    expect(parts.length).toBe(2)
  })

  it('numbers the files in album order, padded, so names never collide', () => {
    const files = Array.from({ length: 12 }, () => file('IMG.jpg', 1))
    const names = zipEntryNames(files)
    expect(names[0]).toBe('01 - IMG.jpg')
    expect(names[11]).toBe('12 - IMG.jpg')
    expect(new Set(names).size).toBe(12)
  })
})
