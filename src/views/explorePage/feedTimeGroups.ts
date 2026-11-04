import type { IFeedItem } from '@/services/feedService'

// Repères dans le temps du fil d'actualité : « Aujourd'hui », « Hier », « Cette semaine »,
// « Ce mois-ci », puis « Plus tôt ». Un intertitre est posé devant la 1re publication de chaque
// période (le fil est déjà trié du plus récent au plus ancien).

export const feedItemDate = (item: IFeedItem): string | undefined =>
  item.feedType === 'album' ? item.createdAt : (item.displayedOnHomePageAt ?? undefined)

const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()

export const feedPeriodOf = (iso: string | undefined, now = new Date()): string => {
  if (!iso) return 'Plus tôt'
  const days = Math.round((startOfDay(now) - startOfDay(new Date(iso))) / 86_400_000)
  if (days <= 0) return "Aujourd'hui"
  if (days === 1) return 'Hier'
  if (days < 7) return 'Cette semaine'
  if (days < 30) return 'Ce mois-ci'
  return 'Plus tôt'
}

// Intertitre à afficher avant chaque publication (ou null s'il est le même que la précédente).
export const feedPeriodHeadings = (items: IFeedItem[], now = new Date()): (string | null)[] => {
  let previous: string | null = null
  return items.map((item) => {
    const period = feedPeriodOf(feedItemDate(item), now)
    if (period === previous) return null
    previous = period
    return period
  })
}
