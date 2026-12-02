import { describe, expect, it } from 'vitest'
import {
  cellOf,
  computeMyPhotosLayout,
  monthLabel,
  SECTION_HEADER_HEIGHT,
  sectionAt,
  visibleCells,
  visibleSections
} from './myPhotosLayout'

// 5 photos en avril 2024, 2 en mars 2024, 1 sans date ; 4 colonnes de 100 px (400 px, mobile, gap 2).
const dates = ['2024-04-20', '2024-04-18', '2024-04-18', '2024-04-02', '2024-04-01', '2024-03-30', '2024-03-01', '']

describe('my photos layout', () => {
  const layout = computeMyPhotosLayout(dates, 406, true)

  it('places any single cell like the visible grid does', () => {
    const all = visibleCells(layout, 0, layout.totalHeight)
    for (const cell of all) expect(cellOf(layout, cell.index)).toEqual(cell)
    expect(cellOf(layout, dates.length)).toBeUndefined()
  })

  it('groups photos by month, undated last', () => {
    expect(layout.columns).toBe(4)
    expect(layout.cellSize).toBe(100)
    expect(layout.sections.map((s) => [s.key, s.start, s.count])).toEqual([
      ['2024-04', 0, 5],
      ['2024-03', 5, 2],
      ['', 7, 1]
    ])
    expect(layout.sections.map((s) => s.label)).toEqual(['Avril 2024', 'Mars 2024', 'Sans date'])
  })

  it('reserves the exact height of every month', () => {
    const [april, march, undated] = layout.sections
    expect(april!.height).toBe(SECTION_HEADER_HEIGHT + 2 * 102)
    expect(march!.top).toBe(april!.height)
    expect(undated!.top).toBe(march!.top + SECTION_HEADER_HEIGHT + 102)
    expect(layout.totalHeight).toBe(undated!.top + SECTION_HEADER_HEIGHT + 102)
  })

  it('only returns the cells of the visible rows', () => {
    // 1re ligne d'avril seulement.
    const cells = visibleCells(layout, 0, SECTION_HEADER_HEIGHT + 50)
    expect(cells.map((c) => c.index)).toEqual([0, 1, 2, 3])
    expect(cells[1]).toEqual({ index: 1, top: SECTION_HEADER_HEIGHT, left: 102 })
    // 2e ligne d'avril (1 photo) et début de mars.
    const later = visibleCells(layout, SECTION_HEADER_HEIGHT + 110, layout.sections[1]!.rowsTop + 10)
    expect(later.map((c) => c.index)).toEqual([4, 5, 6])
  })

  it('finds the month at a position', () => {
    expect(sectionAt(layout, 0)?.key).toBe('2024-04')
    expect(sectionAt(layout, layout.sections[1]!.top + 5)?.key).toBe('2024-03')
    expect(sectionAt(layout, layout.totalHeight + 1000)?.key).toBe('')
    expect(visibleSections(layout, -100, -50)).toEqual([])
  })

  it('formats month labels in French', () => {
    expect(monthLabel('2021-04')).toBe('Avril 2021')
    expect(monthLabel('')).toBe('Sans date')
  })

  it('handles an empty library and an unmeasured grid', () => {
    expect(computeMyPhotosLayout([], 400, true).totalHeight).toBe(0)
    expect(visibleCells(computeMyPhotosLayout(dates, 0, true), 0, 1000)).toEqual([])
  })
})
