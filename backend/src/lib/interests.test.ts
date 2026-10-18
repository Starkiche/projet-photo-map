import { describe, expect, it } from 'vitest'
import { exceedsTagLimit, sanitizePhotoTags } from './interests.js'

describe('exceedsTagLimit', () => {
  it('accepts up to the limit', () => {
    expect(exceedsTagLimit(['a', 'b'], [], 2)).toBe(false)
    expect(exceedsTagLimit(['a', 'b', 'c'], [], 2)).toBe(true)
  })

  it('keeps an older over-the-limit list as long as nothing is added', () => {
    expect(exceedsTagLimit(['a', 'b', 'c'], ['a', 'b', 'c', 'd'], 2)).toBe(false)
    expect(exceedsTagLimit(['a', 'b', 'e'], ['a', 'b', 'c', 'd'], 2)).toBe(true)
  })
})

describe('sanitizePhotoTags', () => {
  it('normalizes and dedupes', () => {
    expect(sanitizePhotoTags(['  Coucher   de Soleil ', 'coucher de soleil', '', 'Mer'], [])).toEqual({
      tags: ['coucher de soleil', 'mer']
    })
  })

  it('refuses more than 10 tags', () => {
    const tags = Array.from({ length: 11 }, (_, i) => `tag${i}`)
    expect(sanitizePhotoTags(tags, [])).toEqual({ error: '10 tags maximum par photo' })
  })

  it('refuses a new tag longer than 30 characters, but keeps an existing one', () => {
    const long = 'x'.repeat(31)
    expect('error' in sanitizePhotoTags([long], [])).toBe(true)
    expect(sanitizePhotoTags([long], JSON.stringify([long]))).toEqual({ tags: [long] })
  })

  it('rejects non-string values', () => {
    expect(sanitizePhotoTags([1], [])).toEqual({ error: 'Tags invalides' })
    expect(sanitizePhotoTags('mer', [])).toEqual({ error: 'Tags invalides' })
  })
})
