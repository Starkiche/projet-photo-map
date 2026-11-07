import type { IVoyage } from '@/views/voyagesPage/interfaces/IVoyage'
import type { IVoyageFilter } from '@/views/voyagesPage/interfaces/IvoyageFilter'

// Filtrage de la liste d'albums : partagé par la page (liste affichée) et la feuille de filtres mobile
// (compteur « Voir N albums » calculé sur le brouillon, avant application).

export const normalizeText = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()

// Date de référence d'un album ("DD-MM-YYYY") : sa date de fin, sinon de début — un album de 2023 à
// 2026 est rangé en 2026 (année, ordre dans la liste, filtre par année).
export const albumDate = (voyage: Pick<IVoyage, 'startDate' | 'endDate'>) => voyage.endDate || voyage.startDate || ''
export const getVoyageYear = (voyage: Pick<IVoyage, 'startDate' | 'endDate'>) =>
  Number(albumDate(voyage).split('-')[2]) || 0

const toDate = (d: string) => {
  const [day, month, year] = d.replace(/\//g, '-').split('-')
  return new Date(`${year}-${month}-${day}`)
}

export interface IVoyageMatchOptions {
  filter?: IVoyageFilter
  search?: string | null
}

export const matchVoyage = (
  voyage: Pick<IVoyage, 'title' | 'tags' | 'countries' | 'locations' | 'startDate' | 'endDate'>,
  { filter, search }: IVoyageMatchOptions
): boolean => {
  const searchText = normalizeText((search ?? '').trim())
  if (searchText && !normalizeText(voyage.title ?? '').includes(searchText)) return false

  const tags = filter?.tags ?? []
  // Tags : au moins un des tags sélectionnés (élargit la recherche plutôt qu'une intersection stricte).
  if (tags.length && !tags.some((t) => voyage.tags?.includes(t))) return false

  const country = (filter?.country ?? '').toUpperCase()
  if (country && !(voyage.countries ?? []).some((c) => c.toUpperCase() === country)) return false

  const location = (filter?.location ?? '').toUpperCase()
  if (location && Array.isArray(voyage.locations) && !voyage.locations.some((l) => l.toUpperCase() === location)) return false

  // Dates : l'album doit chevaucher la période (fin après le début du filtre, début avant sa fin).
  if (filter?.startDate && voyage.endDate && !(toDate(voyage.endDate) >= toDate(filter.startDate))) return false
  if (filter?.endDate && voyage.startDate && !(toDate(voyage.startDate) <= toDate(filter.endDate))) return false
  return true
}
