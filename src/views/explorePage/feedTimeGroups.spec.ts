import { describe, expect, it } from 'vitest'
import type { IFeedItem } from '@/services/feedService'
import { feedPeriodHeadings, feedPeriodOf } from './feedTimeGroups'

const now = new Date('2026-11-04T15:00:00')
const album = (createdAt: string) => ({ feedType: 'album', createdAt }) as unknown as IFeedItem
const photo = (displayedOnHomePageAt: string | null) => ({ feedType: 'photo', displayedOnHomePageAt }) as unknown as IFeedItem

describe('repères dans le temps du fil', () => {
  it('période d’une date', () => {
    expect(
      ['2026-11-04T08:00:00', '2026-11-03T23:00:00', '2026-10-31T10:00:00', '2026-10-15T10:00:00', '2026-08-01T10:00:00'].map((d) =>
        feedPeriodOf(d, now)
      )
    ).toEqual(["Aujourd'hui", 'Hier', 'Cette semaine', 'Ce mois-ci', 'Plus tôt'])
    expect(feedPeriodOf(undefined, now)).toBe('Plus tôt')
  })

  it('un intertitre seulement au changement de période', () => {
    const items = [album('2026-11-04T10:00:00'), photo('2026-11-04T09:00:00'), album('2026-11-03T10:00:00'), photo(null)]
    expect(feedPeriodHeadings(items, now)).toEqual(["Aujourd'hui", null, 'Hier', 'Plus tôt'])
  })
})
