// Agrégation pure (pas d'accès DB ici) pour la section "statistiques" de la page profil —
// `countries`/`tags` des voyages sont du JSON sérialisé en TEXT (pas de vraie colonne array
// Postgres), donc l'agrégation se fait en mémoire côté Node plutôt qu'en SQL.

export interface VoyageStatsRow {
  folder: string
  countries: string
  tags: string
}

export interface PhotoStatsRow {
  voyage_folder: string
  cameraModel: string
  largeurPX: number
  longueurPX: number
  date: string
  iso: number | null
  aperture: number | null
  shutterSpeed: number | null
  focalLength: number | null
}

export interface AddressStatsRow {
  country: string
  city: string | null
  typeOfAdress: string
}

export interface ProfileStats {
  topCountries: { name: string; photoCount: number }[]
  totalCountriesVisited: number
  topCameraModels: { model: string; count: number }[]
  avgTagsPerAlbum: number
  orientation: { portraitPct: number; landscapePct: number; squarePct: number }
  mostActiveYear: { year: number; photoCount: number } | null
  exif: {
    sampleSize: number
    hasEnoughExifData: boolean
    iso: { avg: number; buckets: { label: string; pct: number }[] } | null
    aperture: { avg: number; mostCommon: number } | null
    shutterSpeed: { buckets: { label: string; pct: number }[] } | null
    focalLength: { avg: number; buckets: { label: string; pct: number }[] } | null
  }
  addressStats: {
    totalAddresses: number
    topCountries: { name: string; count: number }[]
    topCities: { name: string; count: number }[]
    topTypes: { type: string; count: number }[]
  }
}

// Seuil arbitraire mais raisonnable : en dessous, un graphique EXIF serait trompeur (1-2 points
// suffisent à faire "100% des photos à cet ISO"). Les stats EXIF démarrent vides pour tout le
// monde tant que ce seuil de nouvelles photos uploadées n'est pas atteint (cf. contexte : pas de
// backfill possible sur l'historique existant, l'EXIF d'origine n'étant plus stocké).
const EXIF_MIN_SAMPLE = 5

interface Bucket { label: string; min: number; max: number }

const ISO_BUCKETS: Bucket[] = [
  { label: '< 200', min: -Infinity, max: 200 },
  { label: '200-800', min: 200, max: 800 },
  { label: '800-3200', min: 800, max: 3200 },
  { label: '> 3200', min: 3200, max: Infinity }
]

// Stockée en secondes : plus la valeur est petite, plus l'obturation est rapide.
const SHUTTER_BUCKETS: Bucket[] = [
  { label: 'Plus rapide que 1/500s', min: -Infinity, max: 1 / 500 },
  { label: '1/500s – 1/60s', min: 1 / 500, max: 1 / 60 },
  { label: '1/60s – 1s', min: 1 / 60, max: 1 },
  { label: 'Plus lent qu\'1s', min: 1, max: Infinity }
]

const FOCAL_BUCKETS: Bucket[] = [
  { label: 'Grand-angle (< 24mm)', min: -Infinity, max: 24 },
  { label: 'Standard (24-70mm)', min: 24, max: 70 },
  { label: 'Télé (> 70mm)', min: 70, max: Infinity }
]

function parseJsonArray(text: string): string[] {
  try {
    const parsed: unknown = JSON.parse(text)
    return Array.isArray(parsed) ? (parsed as string[]) : []
  } catch {
    return []
  }
}

function round1(n: number): number {
  return Math.round(n * 10) / 10
}

// Dates des photos en "JJ/MM/AAAA" (format courant) ou en "AAAA-MM-JJ…" / "AAAA:MM:JJ…" (EXIF) :
// on prend le premier groupe de 4 chiffres isolé, où qu'il soit.
function parseYear(dateStr: string): number | null {
  const match = /(?:^|\D)(\d{4})(?:\D|$)/.exec(dateStr ?? '')
  return match?.[1] ? parseInt(match[1], 10) : null
}

function bucketize(values: number[], buckets: Bucket[]): { label: string; pct: number }[] {
  const counts = buckets.map(() => 0)
  for (const v of values) {
    const idx = buckets.findIndex((b) => v >= b.min && v < b.max)
    if (idx !== -1) counts[idx]!++
  }
  const total = values.length
  return buckets.map((b, i) => ({ label: b.label, pct: total > 0 ? round1((counts[i]! / total) * 100) : 0 }))
}

// Valeur la plus fréquente, en regroupant par dixième (ex. f/2.8 et f/2.75 comptent ensemble) pour
// que de légères variations de mesure entre photos ne dispersent pas artificiellement le mode.
function mostCommonRounded(values: number[]): number {
  const counts = new Map<number, number>()
  for (const v of values) {
    const rounded = round1(v)
    counts.set(rounded, (counts.get(rounded) ?? 0) + 1)
  }
  let best = round1(values[0] ?? 0)
  let bestCount = 0
  for (const [val, count] of counts) {
    if (count > bestCount) {
      best = val
      bestCount = count
    }
  }
  return best
}

// Une adresse peut porter plusieurs types à la fois (`typeOfAdress` est un tableau JSON, cf.
// ModalAddAdresse.vue — cases à cocher multiples) : chaque type coché compte pour cette adresse,
// une adresse "Restaurant + A visiter" incrémente donc les deux compteurs plutôt qu'un seul.
function computeAddressStats(addressRows: AddressStatsRow[]): ProfileStats['addressStats'] {
  const countryCounts = new Map<string, number>()
  const cityCounts = new Map<string, number>()
  const typeCounts = new Map<string, number>()

  for (const a of addressRows) {
    if (a.country) countryCounts.set(a.country, (countryCounts.get(a.country) ?? 0) + 1)
    if (a.city) cityCounts.set(a.city, (cityCounts.get(a.city) ?? 0) + 1)
    for (const type of parseJsonArray(a.typeOfAdress)) {
      if (!type) continue
      typeCounts.set(type, (typeCounts.get(type) ?? 0) + 1)
    }
  }

  const topN = <T>(counts: Map<string, number>, map: (name: string, count: number) => T, n = 5): T[] =>
    [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([name, count]) => map(name, count))

  return {
    totalAddresses: addressRows.length,
    topCountries: topN(countryCounts, (name, count) => ({ name, count })),
    topCities: topN(cityCounts, (name, count) => ({ name, count })),
    topTypes: topN(typeCounts, (name, count) => ({ type: name, count }))
  }
}

export function computeProfileStats(
  voyageRows: VoyageStatsRow[],
  photoRows: PhotoStatsRow[],
  addressRows: AddressStatsRow[] = []
): ProfileStats {
  const photoCountByFolder = new Map<string, number>()
  for (const p of photoRows) {
    photoCountByFolder.set(p.voyage_folder, (photoCountByFolder.get(p.voyage_folder) ?? 0) + 1)
  }

  const countryPhotoCounts = new Map<string, number>()
  let tagsSum = 0
  for (const v of voyageRows) {
    const countries = parseJsonArray(v.countries)
    const tags = parseJsonArray(v.tags)
    tagsSum += tags.length
    const photoCount = photoCountByFolder.get(v.folder) ?? 0
    for (const country of countries) {
      if (!country) continue
      countryPhotoCounts.set(country, (countryPhotoCounts.get(country) ?? 0) + photoCount)
    }
  }
  const topCountries = [...countryPhotoCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([name, photoCount]) => ({ name, photoCount }))

  const avgTagsPerAlbum = voyageRows.length > 0 ? round1(tagsSum / voyageRows.length) : 0

  const modelCounts = new Map<string, number>()
  for (const p of photoRows) {
    const model = p.cameraModel?.trim()
    if (!model || model === 'Unknown') continue
    modelCounts.set(model, (modelCounts.get(model) ?? 0) + 1)
  }
  const topCameraModels = [...modelCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([model, count]) => ({ model, count }))

  let portrait = 0, landscape = 0, square = 0
  for (const p of photoRows) {
    if (!p.largeurPX || !p.longueurPX) continue
    if (p.largeurPX === p.longueurPX) square++
    else if (p.largeurPX > p.longueurPX) landscape++
    else portrait++
  }
  const orientedTotal = portrait + landscape + square
  const orientation = orientedTotal > 0
    ? {
      portraitPct: round1((portrait / orientedTotal) * 100),
      landscapePct: round1((landscape / orientedTotal) * 100),
      squarePct: round1((square / orientedTotal) * 100)
    }
    : { portraitPct: 0, landscapePct: 0, squarePct: 0 }

  const yearCounts = new Map<number, number>()
  for (const p of photoRows) {
    const year = parseYear(p.date)
    if (year === null) continue
    yearCounts.set(year, (yearCounts.get(year) ?? 0) + 1)
  }
  let mostActiveYear: { year: number; photoCount: number } | null = null
  for (const [year, photoCount] of yearCounts) {
    if (!mostActiveYear || photoCount > mostActiveYear.photoCount) {
      mostActiveYear = { year, photoCount }
    }
  }

  const isoValues = photoRows.map((p) => p.iso).filter((v): v is number => v !== null && v !== undefined)
  const apertureValues = photoRows.map((p) => p.aperture).filter((v): v is number => v !== null && v !== undefined)
  const shutterValues = photoRows.map((p) => p.shutterSpeed).filter((v): v is number => v !== null && v !== undefined)
  const focalValues = photoRows.map((p) => p.focalLength).filter((v): v is number => v !== null && v !== undefined)

  const sampleSize = isoValues.length

  return {
    topCountries,
    totalCountriesVisited: countryPhotoCounts.size,
    topCameraModels,
    avgTagsPerAlbum,
    orientation,
    mostActiveYear,
    exif: {
      sampleSize,
      hasEnoughExifData: sampleSize >= EXIF_MIN_SAMPLE,
      iso: isoValues.length > 0
        ? { avg: Math.round(isoValues.reduce((s, v) => s + v, 0) / isoValues.length), buckets: bucketize(isoValues, ISO_BUCKETS) }
        : null,
      aperture: apertureValues.length > 0
        ? { avg: round1(apertureValues.reduce((s, v) => s + v, 0) / apertureValues.length), mostCommon: mostCommonRounded(apertureValues) }
        : null,
      shutterSpeed: shutterValues.length > 0
        ? { buckets: bucketize(shutterValues, SHUTTER_BUCKETS) }
        : null,
      focalLength: focalValues.length > 0
        ? { avg: Math.round(focalValues.reduce((s, v) => s + v, 0) / focalValues.length), buckets: bucketize(focalValues, FOCAL_BUCKETS) }
        : null
    },
    addressStats: computeAddressStats(addressRows)
  }
}
