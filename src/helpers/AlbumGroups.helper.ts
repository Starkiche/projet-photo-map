import { normalizeCountryName } from '@/helpers/Flag.helper'
import { albumDate, getVoyageYear } from '@/helpers/VoyageFilter.helper'
import type { IVoyage } from '@/views/voyagesPage/interfaces/IVoyage'

const timeOf = (voyage: IVoyage) => {
  const [day, month, year] = albumDate(voyage).split('-').map(Number)
  return new Date(year || 0, (month || 1) - 1, day || 1).getTime()
}
// Du plus récent au plus ancien (date de fin, sinon de début).
export const sortByRecent = (voyages: IVoyage[]) => [...voyages].sort((a, b) => timeOf(b) - timeOf(a))

// Groupes d'albums de la page Albums (par année ou par pays). L'ordre reçu (du plus récent au plus
// ancien) est gardé dans chaque groupe.
export interface IAlbumGroup {
  key: string
  label: string
  voyages: IVoyage[]
}

export const groupByYear = (voyages: IVoyage[]): IAlbumGroup[] => {
  const groups: IAlbumGroup[] = []
  voyages.forEach((voyage) => {
    const year = getVoyageYear(voyage)
    const key = String(year)
    const last = groups[groups.length - 1]
    if (last?.key === key) last.voyages.push(voyage)
    else groups.push({ key, label: year ? key : 'Sans date', voyages: [voyage] })
  })
  return groups
}

// Du pays qui a le plus d'albums à celui qui en a le moins (à égalité : ordre alphabétique). Un album
// fait dans plusieurs pays est dans chacun d'eux ; ceux sans pays ferment la marche.
export const groupByCountry = (voyages: IVoyage[]): IAlbumGroup[] => {
  const groups = new Map<string, IAlbumGroup>()
  const withoutCountry: IVoyage[] = []
  voyages.forEach((voyage) => {
    const countries = new Map((voyage.countries ?? []).map((name) => [normalizeCountryName(name), name]))
    countries.delete('')
    if (!countries.size) withoutCountry.push(voyage)
    countries.forEach((label, key) => {
      const group = groups.get(key)
      if (group) group.voyages.push(voyage)
      else groups.set(key, { key, label, voyages: [voyage] })
    })
  })
  const sorted = [...groups.values()].sort(
    (a, b) => b.voyages.length - a.voyages.length || a.label.localeCompare(b.label, 'fr')
  )
  if (withoutCountry.length) sorted.push({ key: '', label: 'Sans pays', voyages: withoutCountry })
  return sorted
}
