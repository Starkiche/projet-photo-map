// Géographie du Défi : pays et continent d'un point, pays limitrophes, distances.
// Données générées par scripts/buildChallengeGeo.mjs (frontières Natural Earth 1:10m, un point
// tous les ~2 km dans les Pyrénées contre ~6 km au 1:50m de la carte du jeu). Fichier lu au
// démarrage plutôt qu'importé (8 Mo : trop gros pour le typage de tsc) ; même chemin depuis src/lib
// (dev, tests) et dist/lib (prod).
import fs from 'fs'

export type ContinentCode = 'AF' | 'AS' | 'EU' | 'NA' | 'SA' | 'OC'
export const CONTINENT_CODES: ContinentCode[] = ['AF', 'AS', 'EU', 'NA', 'SA', 'OC']
export const CONTINENT_NAMES: Record<ContinentCode, string> = {
  AF: 'Afrique',
  AS: 'Asie',
  EU: 'Europe',
  NA: 'Amérique du Nord',
  SA: 'Amérique du Sud',
  OC: 'Océanie'
}

// Anneau aplati en entiers (degrés × scale) : [lng0, lat0, lng1, lat1, …].
type FlatRing = number[]
type BBox = [number, number, number, number] // minLng, minLat, maxLng, maxLat (en entiers)

export interface ChallengeCountry {
  id: string
  name: string
  continent: ContinentCode | null
  neighbors: string[]
}

interface CountryPart {
  // Continent de la partie (outre-mer : Réunion = Afrique, Guyane = Amérique du Sud…).
  continent: ContinentCode | null
  rings: FlatRing[] // contour extérieur puis trous
  bbox: BBox
}

interface IndexedCountry extends ChallengeCountry {
  parts: CountryPart[]
  bbox: BBox
}

// Pays et continent d'un point : le continent est celui de la partie du pays où tombe le point.
export interface PlaceAnswer {
  country: ChallengeCountry
  continent: ContinentCode | null
}

interface RawData {
  scale: number
  countries: (ChallengeCountry & { parts: { continent: ContinentCode | null; rings: FlatRing[] }[] })[]
}

const raw = JSON.parse(
  fs.readFileSync(new URL('../../data/challenge/countries.json', import.meta.url), 'utf8')
) as RawData
const SCALE = raw.scale

const ringBBox = (ring: FlatRing): BBox => {
  let minLng = Infinity, minLat = Infinity, maxLng = -Infinity, maxLat = -Infinity
  for (let i = 0; i < ring.length; i += 2) {
    minLng = Math.min(minLng, ring[i]!)
    maxLng = Math.max(maxLng, ring[i]!)
    minLat = Math.min(minLat, ring[i + 1]!)
    maxLat = Math.max(maxLat, ring[i + 1]!)
  }
  return [minLng, minLat, maxLng, maxLat]
}

const inBBox = (lng: number, lat: number, [minLng, minLat, maxLng, maxLat]: BBox) =>
  lng >= minLng && lng <= maxLng && lat >= minLat && lat <= maxLat

const countries: IndexedCountry[] = raw.countries.map((c) => {
  const parts = c.parts.map((p) => ({ continent: p.continent, rings: p.rings, bbox: ringBBox(p.rings[0] ?? []) }))
  const bbox: BBox = [
    Math.min(...parts.map((p) => p.bbox[0])),
    Math.min(...parts.map((p) => p.bbox[1])),
    Math.max(...parts.map((p) => p.bbox[2])),
    Math.max(...parts.map((p) => p.bbox[3]))
  ]
  return { id: c.id, name: c.name, continent: c.continent, neighbors: c.neighbors, parts, bbox }
})
const byId = new Map(countries.map((c) => [c.id, c]))

// Codes fusionnés dans un autre pays (cf. MERGED_INTO dans scripts/buildChallengeGeo.mjs) : un
// défi tiré avant la fusion peut encore porter l'ancien code.
const COUNTRY_ALIASES: Record<string, string> = { ISR: 'PSX' }
export const resolveCountryId = (id: string) => COUNTRY_ALIASES[id] ?? id

export const getCountry = (id: string): ChallengeCountry | undefined => {
  const c = byId.get(resolveCountryId(id))
  return c ? { id: c.id, name: c.name, continent: c.continent, neighbors: c.neighbors } : undefined
}

export const isContinentCode = (value: unknown): value is ContinentCode =>
  typeof value === 'string' && (CONTINENT_CODES as string[]).includes(value)

// Point dans un anneau aplati (lancer de rayon).
const inRing = (lng: number, lat: number, ring: FlatRing) => {
  let inside = false
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
    const xi = ring[i]!, yi = ring[i + 1]!
    const xj = ring[j]!, yj = ring[j + 1]!
    if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}

// Partie = contour extérieur + trous éventuels.
const inPart = (lng: number, lat: number, part: CountryPart) =>
  !!part.rings[0] &&
  inBBox(lng, lat, part.bbox) &&
  inRing(lng, lat, part.rings[0]) &&
  !part.rings.slice(1).some((hole) => inRing(lng, lat, hole))

export const haversineKm = (lat1: number, lng1: number, lat2: number, lng2: number) => {
  const toRad = (d: number) => (d * Math.PI) / 180
  const dLat = toRad(lat2 - lat1)
  const dLng = toRad(lng2 - lng1)
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2
  return 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(a)))
}

const answerFor = (c: IndexedCountry, part: CountryPart): PlaceAnswer => ({
  country: { id: c.id, name: c.name, continent: c.continent, neighbors: c.neighbors },
  continent: part.continent ?? c.continent
})

// Pays (et continent de la partie du pays) contenant le point ; à défaut (photo prise en bord de
// mer, juste hors des frontières), la partie dont un sommet de frontière est le plus proche.
export const placeAt = (lat: number, lng: number): PlaceAnswer | null => {
  const x = Math.round(lng * SCALE)
  const y = Math.round(lat * SCALE)
  for (const c of countries) {
    if (!inBBox(x, y, c.bbox)) continue
    const part = c.parts.find((p) => inPart(x, y, p))
    if (part) return answerFor(c, part)
  }
  // Parties proches d'abord (cadre élargi de ~1°) : évite de parcourir les 550 000 sommets du monde
  // pour une photo prise sur une plage.
  const near = (margin: number) =>
    countries.flatMap((c) =>
      c.parts
        .filter(({ bbox: [a, b, cc, d] }) => x >= a - margin && x <= cc + margin && y >= b - margin && y <= d + margin)
        .map((part) => ({ c, part }))
    )
  const nearby = near(SCALE)
  const candidates = nearby.length ? nearby : near(Infinity)
  let best: { country: IndexedCountry; part: CountryPart } | null = null
  let bestKm = Infinity
  for (const { c, part } of candidates) {
    const ring = part.rings[0] ?? []
    for (let i = 0; i < ring.length; i += 2) {
      const km = haversineKm(lat, lng, ring[i + 1]! / SCALE, ring[i]! / SCALE)
      if (km < bestKm) {
        bestKm = km
        best = { country: c, part }
      }
    }
  }
  const found = best as { country: IndexedCountry; part: CountryPart } | null
  return found ? answerFor(found.country, found.part) : null
}
