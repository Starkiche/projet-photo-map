// Géographie du Défi : pays et continent d'un point, pays limitrophes, distances.
// Données générées par scripts/buildChallengeGeo.mjs (frontières Natural Earth 1:50m).
import countriesData from '../data/challenge/countries.json' with { type: 'json' }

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

type Ring = [number, number][]
type Geometry = { type: 'Polygon'; coordinates: Ring[] } | { type: 'MultiPolygon'; coordinates: Ring[][] }

export interface ChallengeCountry {
  id: string
  name: string
  continent: ContinentCode | null
  neighbors: string[]
}

interface IndexedCountry extends ChallengeCountry {
  polygons: Ring[][]
  // Continent de chaque polygone (outre-mer : Réunion = Afrique, Guyane = Amérique du Sud…).
  partContinents: (ContinentCode | null)[]
  bbox: [number, number, number, number] // minLng, minLat, maxLng, maxLat
}

// Pays et continent d'un point : le continent est celui de la partie du pays où tombe le point.
export interface PlaceAnswer {
  country: ChallengeCountry
  continent: ContinentCode | null
}

type RawCountry = ChallengeCountry & { geometry: Geometry; partContinents: (ContinentCode | null)[] }

const countries: IndexedCountry[] = (countriesData as unknown as RawCountry[]).map((c) => {
  const polygons = c.geometry.type === 'Polygon' ? [c.geometry.coordinates] : c.geometry.coordinates
  let minLng = Infinity, minLat = Infinity, maxLng = -Infinity, maxLat = -Infinity
  for (const poly of polygons) {
    for (const [lng, lat] of poly[0] ?? []) {
      minLng = Math.min(minLng, lng)
      maxLng = Math.max(maxLng, lng)
      minLat = Math.min(minLat, lat)
      maxLat = Math.max(maxLat, lat)
    }
  }
  return {
    id: c.id,
    name: c.name,
    continent: c.continent,
    neighbors: c.neighbors,
    polygons,
    partContinents: c.partContinents,
    bbox: [minLng, minLat, maxLng, maxLat]
  }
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

// Point dans un anneau (lancer de rayon).
const inRing = (lng: number, lat: number, ring: Ring) => {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]!
    const [xj, yj] = ring[j]!
    if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}

// Polygone = contour extérieur + trous éventuels.
const inPolygon = (lng: number, lat: number, polygon: Ring[]) =>
  !!polygon[0] && inRing(lng, lat, polygon[0]) && !polygon.slice(1).some((hole) => inRing(lng, lat, hole))

export const haversineKm = (lat1: number, lng1: number, lat2: number, lng2: number) => {
  const toRad = (d: number) => (d * Math.PI) / 180
  const dLat = toRad(lat2 - lat1)
  const dLng = toRad(lng2 - lng1)
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2
  return 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(a)))
}

const answerFor = (c: IndexedCountry, partIndex: number): PlaceAnswer => ({
  country: { id: c.id, name: c.name, continent: c.continent, neighbors: c.neighbors },
  continent: c.partContinents[partIndex] ?? c.continent
})

// Pays (et continent de la partie du pays) contenant le point ; à défaut (photo prise en bord de
// mer, juste hors des frontières simplifiées), la partie dont un sommet de frontière est le plus
// proche.
export const placeAt = (lat: number, lng: number): PlaceAnswer | null => {
  for (const c of countries) {
    const [minLng, minLat, maxLng, maxLat] = c.bbox
    if (lng < minLng || lng > maxLng || lat < minLat || lat > maxLat) continue
    const partIndex = c.polygons.findIndex((polygon) => inPolygon(lng, lat, polygon))
    if (partIndex >= 0) return answerFor(c, partIndex)
  }
  let best: { country: IndexedCountry; partIndex: number } | null = null
  let bestKm = Infinity
  for (const c of countries) {
    c.polygons.forEach((polygon, partIndex) => {
      for (const [vLng, vLat] of polygon[0] ?? []) {
        const km = haversineKm(lat, lng, vLat, vLng)
        if (km < bestKm) {
          bestKm = km
          best = { country: c, partIndex }
        }
      }
    })
  }
  const found = best as { country: IndexedCountry; partIndex: number } | null
  return found ? answerFor(found.country, found.partIndex) : null
}
