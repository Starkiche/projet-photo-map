import { describe, expect, it } from 'vitest'
import { computeJustifiedRows, justifiedPhotoSrc, photoRatio, targetRowHeight } from './justifiedLayout'

describe('justified layout', () => {
  it('fills each row to the exact width', () => {
    // 1 000 px, gap 10, hauteur visée 200 : 4 photos 3:2 (300 px chacune) débordent → rangée de 3.
    const rows = computeJustifiedRows([1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5], 1000, 200, 10)
    expect(rows.map((r) => [r.start, r.count, r.filled])).toEqual([
      [0, 3, true],
      [3, 3, true],
      [6, 1, false]
    ])
    const first = rows[0]!
    expect(first.height * 1.5 * 3 + 2 * 10).toBeCloseTo(1000)
  })

  it('keeps the incomplete last row at the target height', () => {
    const rows = computeJustifiedRows([1, 1], 1000, 200, 10)
    expect(rows).toEqual([{ start: 0, count: 2, height: 200, filled: false }])
  })

  it('closes a row without the overflowing photo when that is closer to the target height', () => {
    // 3 verticales (0,75) puis un panorama (3) : avec le panorama, la rangée serait très basse.
    const rows = computeJustifiedRows([0.75, 0.75, 0.75, 3], 700, 280, 0)
    expect(rows[0]).toMatchObject({ start: 0, count: 3, filled: true })
    expect(rows[0]!.height).toBeCloseTo(700 / 2.25)
    expect(rows[1]).toMatchObject({ start: 3, count: 1, filled: true })
  })

  it('returns no row before the grid is measured', () => {
    expect(computeJustifiedRows([1, 1], 0, 200, 10)).toEqual([])
  })

  it('clamps extreme ratios and falls back to a square', () => {
    expect(photoRatio(10000, 1000)).toBe(3)
    expect(photoRatio(500, 2000)).toBe(0.5)
    expect(photoRatio(0, 0)).toBe(1)
    expect(photoRatio(4000, 3000)).toBeCloseTo(4 / 3)
  })

  it('uses taller rows on wider grids', () => {
    expect(targetRowHeight(900)).toBeLessThan(targetRowHeight(1200))
    expect(targetRowHeight(1200)).toBeLessThan(targetRowHeight(1600))
  })

  it('uses the row thumbnail unless the row is too tall for it or it is missing', () => {
    const photo = { rowThumb: 'row', url: 'url', full: 'full' }
    expect(justifiedPhotoSrc(photo, 340, 2)).toBe('row')
    expect(justifiedPhotoSrc(photo, 500, 2)).toBe('url')
    expect(justifiedPhotoSrc({ url: 'url', full: 'full' }, 300, 1)).toBe('url')
    expect(justifiedPhotoSrc({ url: '', full: 'full' }, 300, 1)).toBe('full')
  })
})
