import { describe, expect, it } from 'vitest'
import { commonCountries, computeProfileOverview, parseYear, type OverviewVoyageRow } from './profileOverview.js'

const voyage = (over: Partial<OverviewVoyageRow>): OverviewVoyageRow => ({
  folder: 'f',
  title: 'Album',
  cover: null,
  countries: '[]',
  locations: '[]',
  startDate: null,
  endDate: null,
  created_at: '2024-01-01T00:00:00Z',
  ...over
})

describe('computeProfileOverview', () => {
  it('trie les derniers albums et ignore la couverture « Photo »', () => {
    const result = computeProfileOverview(
      [
        voyage({ folder: 'old', created_at: '2020-01-01T00:00:00Z', cover: 'a.jpg' }),
        voyage({ folder: 'new', created_at: '2025-01-01T00:00:00Z', cover: 'Photo' })
      ],
      [],
      [],
      []
    )
    expect(result.recentAlbums.map((a) => a.folder)).toEqual(['new', 'old'])
    expect(result.recentAlbums[0]!.cover).toBeUndefined()
    expect(result.recentAlbums[1]!.cover).toBe('a.jpg')
  })

  it('regroupe les pays malgré les accents et compte albums et adresses', () => {
    const result = computeProfileOverview(
      [voyage({ countries: '["États-Unis","Japon"]' }), voyage({ countries: '["etats unis"]' })],
      [{ country: 'Japon', city: 'Tokyo', typeOfAdress: '["Restaurant","Bar"]' }],
      [],
      []
    )
    expect(result.countries).toEqual([
      { name: 'États-Unis', albumCount: 2, addressCount: 0 },
      { name: 'Japon', albumCount: 1, addressCount: 1 }
    ])
    expect(result.addressTypes).toEqual([
      { type: 'Restaurant', count: 1 },
      { type: 'Bar', count: 1 }
    ])
  })

  it('compte les villes des adresses et des étapes, et trouve la première et la meilleure année', () => {
    const result = computeProfileOverview(
      [voyage({ locations: '["Kyoto","Tokyo"]', startDate: '2018-04-02' })],
      [{ country: 'Japon', city: 'tokyo', typeOfAdress: '[]' }],
      [
        { year: '2021', count: '40' },
        { year: '2019', count: '3' },
        { year: null, count: '9' }
      ],
      []
    )
    expect(result.cityCount).toBe(2)
    expect(result.sinceYear).toBe(2018)
    expect(result.mostActiveYear).toEqual({ year: 2021, photoCount: 40 })
  })
})

describe('parseYear', () => {
  it('lit les formats de date courants et rejette les années absurdes', () => {
    expect(parseYear('12/05/2021')).toBe(2021)
    expect(parseYear('2021:05:12 10:00:00')).toBe(2021)
    expect(parseYear('0000')).toBeNull()
    expect(parseYear(null)).toBeNull()
  })
})

describe('commonCountries', () => {
  it('garde l’orthographe du profil consulté', () => {
    expect(commonCountries([{ name: 'Thaïlande' }, { name: 'Pérou' }], [{ name: 'thailande' }])).toEqual(['Thaïlande'])
  })
})
