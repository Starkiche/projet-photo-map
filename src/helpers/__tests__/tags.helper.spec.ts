import { describe, expect, it } from 'vitest'
import { findSimilarTag, matchTags, normalizeTag, splitTagInput, tagKey } from '../tags.helper'

describe('tags.helper', () => {
  it('normalise comme le serveur', () => {
    expect(normalizeTag('  Coucher   de Soleil ')).toBe('coucher de soleil')
  })

  it('même clé aux accents, pluriel et tirets près', () => {
    expect(tagKey('Plages')).toBe(tagKey('plage'))
    expect(tagKey('été')).toBe(tagKey('ete'))
    expect(tagKey('coucher-de-soleil')).toBe(tagKey('coucher de soleil'))
    expect(tagKey('bus')).not.toBe(tagKey('bu'))
  })

  it('trouve un tag existant presque identique, jamais lui-même', () => {
    expect(findSimilarTag('Plages', ['mer', 'plage'])).toBe('plage')
    expect(findSimilarTag('plage', ['plage'])).toBeNull()
    expect(findSimilarTag('montagne', ['mer'])).toBeNull()
  })

  it('autocomplétion : début de mot d’abord, puis le reste, les plus utilisés en tête', () => {
    const known = [
      { tag: 'bord de mer', count: 50 },
      { tag: 'mer', count: 3 },
      { tag: 'mercredi', count: 10 },
      { tag: 'montagne', count: 99 }
    ]
    expect(matchTags('mer', known).map((t) => t.tag)).toEqual(['mercredi', 'mer', 'bord de mer'])
    expect(matchTags('', known)).toEqual([])
  })

  it('découpe la saisie aux virgules (pas aux espaces)', () => {
    expect(splitTagInput('mer, Coucher de soleil ;; plage,')).toEqual(['mer', 'coucher de soleil', 'plage'])
  })
})
