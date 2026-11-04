import { describe, expect, it } from 'vitest'
import { PALETTE, PALETTE_FAMILIES, colorDeltaE, nearestPaletteColor, normalizeHexColor, paletteRgba } from './palette'

describe('palette fixe', () => {
  it('chaque couleur est rangée dans une seule famille', () => {
    const listed = PALETTE_FAMILIES.flatMap((family) => family.colors)
    expect(new Set(listed).size).toBe(listed.length)
    expect([...listed].sort()).toEqual(Object.keys(PALETTE).sort())
  })

  it('couleur la plus proche', () => {
    expect(nearestPaletteColor('#fff').name).toBe('pmWhite')
    expect(nearestPaletteColor('#1f1f22').name).toBe('pmInk')
    expect(nearestPaletteColor('#44593a').name).toBe('pmForest')
    expect(nearestPaletteColor('#e7c873').name).toBe('pmGoldLight')
    expect(nearestPaletteColor('#1d1d20').deltaE).toBe(0)
  })

  it('outils', () => {
    expect(normalizeHexColor('#ABC')).toBe('#aabbcc')
    expect(normalizeHexColor('#11223344')).toBe('#112233')
    expect(colorDeltaE('#000000', '#ffffff')).toBeGreaterThan(99)
    expect(paletteRgba('pmBlack', 0.5)).toBe('rgba(0, 0, 0, 0.5)')
  })
})
