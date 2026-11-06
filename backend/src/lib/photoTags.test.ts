import { describe, expect, it } from 'vitest'
import { applyTagChanges, parseTagList, renameTagInList, storedTags } from './photoTags.js'

describe('parseTagList', () => {
  it('nettoie, met en minuscules et retire les doublons', () => {
    expect(parseTagList(['  Plage ', 'plage', 'Coucher   de soleil', ''])).toEqual({ tags: ['plage', 'coucher de soleil'] })
  })

  it('refuse un tag trop long ou une liste invalide', () => {
    expect(parseTagList(['a'.repeat(31)])).toHaveProperty('error')
    expect(parseTagList('plage')).toHaveProperty('error')
    expect(parseTagList([3])).toHaveProperty('error')
  })

  it('absent : liste vide', () => {
    expect(parseTagList(undefined)).toEqual({ tags: [] })
  })
})

describe('applyTagChanges', () => {
  it('ajoute à la fin sans doublon et retire', () => {
    expect(applyTagChanges(['mer', 'été'], ['plage', 'mer'], ['été'], false)).toEqual({ status: 'updated', tags: ['mer', 'plage'] })
  })

  it('rien ne change : unchanged', () => {
    expect(applyTagChanges(['mer'], ['mer'], ['montagne'], false)).toEqual({ status: 'unchanged' })
  })

  it('photo qui dépasserait 10 tags : laissée telle quelle', () => {
    const ten = Array.from({ length: 10 }, (_, i) => `t${i}`)
    expect(applyTagChanges(ten, ['nouveau'], [], false)).toEqual({ status: 'skipped', reason: 'full' })
    // Retirer en même temps libère la place.
    expect(applyTagChanges(ten, ['nouveau'], ['t0'], false)).toMatchObject({ status: 'updated' })
  })

  it('photo de la vitrine : garde au moins un tag', () => {
    expect(applyTagChanges(['mer'], [], ['mer'], true)).toEqual({ status: 'skipped', reason: 'featured' })
    expect(applyTagChanges(['mer'], [], ['mer'], false)).toEqual({ status: 'updated', tags: [] })
  })
})

describe('renameTagInList', () => {
  it('renomme à sa place', () => {
    expect(renameTagInList(['mer', 'plages', 'été'], 'plages', 'plage')).toEqual(['mer', 'plage', 'été'])
  })

  it('fusionne si le nouveau nom existe déjà', () => {
    expect(renameTagInList(['plage', 'mer', 'plages'], 'plages', 'plage')).toEqual(['plage', 'mer'])
  })
})

describe('storedTags', () => {
  it('lit un tableau ou du texte JSON', () => {
    expect(storedTags(['a', 1, 'b'])).toEqual(['a', 'b'])
    expect(storedTags('["a"]')).toEqual(['a'])
    expect(storedTags('pas du json')).toEqual([])
    expect(storedTags(null)).toEqual([])
  })
})
