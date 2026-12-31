import type { IVoyage } from '@/views/voyagesPage/interfaces/IVoyage'
import { describe, expect, it } from 'vitest'
import { groupByCountry, groupByYear, sortByRecent } from '../AlbumGroups.helper'

const album = (id: number, countries: string[], endDate = '') => ({ id, countries, startDate: '', endDate }) as IVoyage
const summary = (groups: ReturnType<typeof groupByYear>) => groups.map((g) => [g.label, g.voyages.map((v) => v.id)])

describe('sortByRecent', () => {
  it('trie du plus récent au plus ancien, les albums sans date à la fin', () => {
    const albums = [album(1, []), album(2, [], '01-02-2024'), album(3, [], '15-02-2024'), album(4, [], '31-12-2025')]
    expect(sortByRecent(albums).map((v) => v.id)).toEqual([4, 3, 2, 1])
  })
})

describe('groupByYear', () => {
  it('regroupe par année en gardant l’ordre, les albums sans date à part', () => {
    const albums = [album(1, [], '02-05-2025'), album(2, [], '01-01-2025'), album(3, [], '01-01-2023'), album(4, [])]
    expect(summary(groupByYear(albums))).toEqual([
      ['2025', [1, 2]],
      ['2023', [3]],
      ['Sans date', [4]]
    ])
  })
})

describe('groupByCountry', () => {
  it('classe du pays le plus fourni au moins fourni, puis par ordre alphabétique', () => {
    const albums = [album(1, ['Portugal']), album(2, ['Italie']), album(3, ['Espagne']), album(4, ['Italie'])]
    expect(summary(groupByCountry(albums))).toEqual([
      ['Italie', [2, 4]],
      ['Espagne', [3]],
      ['Portugal', [1]]
    ])
  })

  it('met un album dans chacun de ses pays, une seule fois malgré les variantes d’écriture', () => {
    const albums = [album(1, ['Thaïlande', 'Laos']), album(2, ['Thailande', 'THAÏLANDE'])]
    expect(summary(groupByCountry(albums))).toEqual([
      ['Thaïlande', [1, 2]],
      ['Laos', [1]]
    ])
  })

  it('met les albums sans pays à la fin, même les plus nombreux', () => {
    expect(summary(groupByCountry([album(1, []), album(2, []), album(3, ['Japon'])]))).toEqual([
      ['Japon', [3]],
      ['Sans pays', [1, 2]]
    ])
  })
})
