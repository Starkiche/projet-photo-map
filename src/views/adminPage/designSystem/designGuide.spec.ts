import { describe, expect, it } from 'vitest'
import type { IDesignInventory } from './designInventory.types'
import { TEXT_SCALE, colorDistance, filterInventory, nearestStep, nearestThemeColor, readableOn } from './designGuide'

describe('charte graphique', () => {
  it('pas le plus proche de l’échelle', () => {
    expect(nearestStep(12.48, TEXT_SCALE)).toBe(12)
    expect(nearestStep(13.6, TEXT_SCALE)).toBe(14)
    expect(nearestStep(25.6, TEXT_SCALE)).toBe(28)
    expect(nearestStep(200, TEXT_SCALE)).toBe(36)
  })

  it('couleur du thème la plus proche', () => {
    const palette = { primary: '#44593a', white: '#FFFFFF', surface: 'rgb(1,2,3)' }
    expect(nearestThemeColor('#44593a', palette)).toEqual({ name: 'primary', hex: '#44593a', distance: 0 })
    expect(nearestThemeColor('#fefefe', palette)?.name).toBe('white')
    expect(colorDistance('#000', '#000000')).toBe(0)
    expect(readableOn('#ffffff')).toBe('#1e1e1e')
    expect(readableOn('#44593a')).toBe('#ffffff')
  })

  it('filtre l’inventaire par fichier', () => {
    const usage = (value: string, files: [string, number][]) => ({
      value,
      count: files.reduce((sum, [, count]) => sum + count, 0),
      files: files.map(([file, count]) => ({ file, count }))
    })
    const inventory = {
      generatedAt: 'x',
      fileCount: 2,
      fonts: [usage('Caveat', [['views/a/A.vue', 2], ['views/b/B.vue', 1]]), usage('Georgia', [['views/b/B.vue', 3]])]
    } as unknown as IDesignInventory
    const filtered = filterInventory(inventory, 'views/a')
    expect(filtered.fonts).toEqual([usage('Caveat', [['views/a/A.vue', 2]])])
    expect(filterInventory(inventory, ' ')).toBe(inventory)
  })
})
