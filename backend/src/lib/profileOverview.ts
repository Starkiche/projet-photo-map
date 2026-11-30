// Aperçu d'un profil (GET /api/users/:username/overview) : de quoi faire vivre la page profil d'un
// autre sans ouvrir ses rubriques — dernier album, aperçus des tuiles (couvertures, points du globe,
// types d'adresses), bande « passeport » (pays, villes, depuis quand) et ce qu'on a en commun.
// Agrégation pure ici (pas d'accès DB), comme lib/profileStats.ts : `countries`, `locations` et
// `typeOfAdress` sont du JSON sérialisé en TEXT.

export interface OverviewVoyageRow {
  folder: string
  title: string
  cover: string | null
  countries: string
  locations: string
  startDate: string | null
  endDate: string | null
  created_at: Date | string
}

export interface OverviewAddressRow {
  country: string | null
  city: string | null
  typeOfAdress: string
}

export interface OverviewYearRow {
  year: string | null
  count: string | number
}

export interface ProfileOverviewAlbum {
  folder: string
  title: string
  cover?: string
  countries: string[]
  startDate?: string
  endDate?: string
  createdAt: string
}

export interface ProfileOverview {
  recentAlbums: ProfileOverviewAlbum[]
  // [lat, lng] arrondis au dixième de degré (≈ 10 km), dédoublonnés : assez pour une petite carte.
  geoPoints: [number, number][]
  addressTypes: { type: string; count: number }[]
  // Pays des albums et des adresses, les plus présents d'abord.
  countries: { name: string; albumCount: number; addressCount: number }[]
  cityCount: number
  sinceYear: number | null
  mostActiveYear: { year: number; photoCount: number } | null
}

export const RECENT_ALBUMS_LIMIT = 4

function parseJsonArray(text: string | null | undefined): string[] {
  try {
    const parsed: unknown = JSON.parse(text ?? '[]')
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string' && v.trim() !== '') : []
  } catch {
    return []
  }
}

// Même normalisation que le front (Flag.helper.ts, normalizeCountryName) : « États-Unis » et
// « etats unis » sont le même pays.
export const normalizeName = (name: string): string =>
  name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z]+/g, ' ')
    .trim()

// Premier groupe de 4 chiffres isolé (« 12/05/2021 », « 2021-05-12 », « 2021:05:12 »).
export function parseYear(text: string | null | undefined): number | null {
  const match = /(?:^|\D)(\d{4})(?:\D|$)/.exec(text ?? '')
  if (!match?.[1]) return null
  const year = parseInt(match[1], 10)
  return year >= 1900 && year <= new Date().getFullYear() + 1 ? year : null
}

const hasCover = (cover: string | null): cover is string => !!cover && cover !== 'Photo'

// Pays d'un ensemble d'albums et d'adresses, regroupés par nom normalisé (orthographe : la première vue).
export function collectCountries(
  voyages: Pick<OverviewVoyageRow, 'countries'>[],
  addresses: Pick<OverviewAddressRow, 'country'>[]
): ProfileOverview['countries'] {
  const byKey = new Map<string, { name: string; albumCount: number; addressCount: number }>()
  const entry = (name: string) => {
    const key = normalizeName(name)
    let found = byKey.get(key)
    if (!found) {
      found = { name: name.trim(), albumCount: 0, addressCount: 0 }
      byKey.set(key, found)
    }
    return found
  }
  for (const v of voyages) {
    // Un pays cité deux fois dans le même album ne compte qu'une fois.
    for (const name of new Set(parseJsonArray(v.countries))) entry(name).albumCount++
  }
  for (const a of addresses) if (a.country?.trim()) entry(a.country).addressCount++
  return [...byKey.values()]
    .filter((c) => normalizeName(c.name) !== '')
    .sort((a, b) => b.albumCount * 3 + b.addressCount - (a.albumCount * 3 + a.addressCount) || a.name.localeCompare(b.name, 'fr'))
}

export function computeProfileOverview(
  voyages: OverviewVoyageRow[],
  addresses: OverviewAddressRow[],
  photoYears: OverviewYearRow[],
  geoPoints: [number, number][]
): ProfileOverview {
  const recentAlbums = [...voyages]
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .slice(0, RECENT_ALBUMS_LIMIT)
    .map((v) => ({
      folder: v.folder,
      title: v.title,
      ...(hasCover(v.cover) && { cover: v.cover }),
      countries: parseJsonArray(v.countries),
      ...(v.startDate && { startDate: v.startDate }),
      ...(v.endDate && { endDate: v.endDate }),
      createdAt: new Date(v.created_at).toISOString()
    }))

  const typeCounts = new Map<string, number>()
  for (const a of addresses) {
    for (const type of new Set(parseJsonArray(a.typeOfAdress))) typeCounts.set(type, (typeCounts.get(type) ?? 0) + 1)
  }
  const addressTypes = [...typeCounts.entries()].sort((a, b) => b[1] - a[1]).map(([type, count]) => ({ type, count }))

  // Villes : celles des adresses et les étapes des albums.
  const cities = new Set<string>()
  for (const a of addresses) if (a.city?.trim()) cities.add(normalizeName(a.city))
  for (const v of voyages) for (const place of parseJsonArray(v.locations)) cities.add(normalizeName(place))
  cities.delete('')

  // Depuis quand : la plus ancienne année de photo ou de début d'album.
  let sinceYear: number | null = null
  let mostActiveYear: ProfileOverview['mostActiveYear'] = null
  const photoCountByYear = new Map<number, number>()
  for (const row of photoYears) {
    const year = parseYear(row.year)
    if (year === null) continue
    photoCountByYear.set(year, (photoCountByYear.get(year) ?? 0) + Number(row.count))
  }
  for (const [year, photoCount] of photoCountByYear) {
    if (sinceYear === null || year < sinceYear) sinceYear = year
    if (!mostActiveYear || photoCount > mostActiveYear.photoCount) mostActiveYear = { year, photoCount }
  }
  for (const v of voyages) {
    const year = parseYear(v.startDate)
    if (year !== null && (sinceYear === null || year < sinceYear)) sinceYear = year
  }

  return {
    recentAlbums,
    geoPoints,
    addressTypes,
    countries: collectCountries(voyages, addresses),
    cityCount: cities.size,
    sinceYear,
    mostActiveYear
  }
}

// Pays que le visiteur a aussi (ses propres albums et adresses), dans l'orthographe du profil consulté.
export function commonCountries(profileCountries: { name: string }[], viewerCountries: { name: string }[]): string[] {
  const viewerKeys = new Set(viewerCountries.map((c) => normalizeName(c.name)))
  return profileCountries.filter((c) => viewerKeys.has(normalizeName(c.name))).map((c) => c.name)
}
