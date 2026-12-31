// Cadrage de la carte du Défi sur un continent ou un pays. L'emprise brute des frontières ne suffit
// pas : les zones à cheval sur la ligne de changement de date (Aléoutiennes, Tchoukotka, Fidji…)
// vont de -180° à 180°, et la carte restait alors centrée sur le monde entier.

import type { FeatureCollection, Geometry } from 'geojson'

// Emprise [ouest, sud, est, nord] en degrés ; l'est peut dépasser 180 (de l'autre côté de la ligne).
export type FocusBox = [west: number, south: number, east: number, north: number]

// Zones centrées sur leur partie principale plutôt que sur leurs îles et terres lointaines.
const CONTINENT_BOXES: Record<string, FocusBox> = {
  EU: [-12, 35, 42, 70],
  NA: [-168, 8, -52, 72],
  OC: [112, -47, 180, 0]
}
const COUNTRY_BOXES: Record<string, FocusBox> = {
  USA: [-125, 24.5, -66.5, 49.5],
  RUS: [27, 42, 180, 77],
  NZL: [166, -47.5, 179, -34]
}

const polygonBoxes = (geometry: Geometry): FocusBox[] => {
  const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.type === 'MultiPolygon' ? geometry.coordinates : []
  return polygons.map((polygon) => {
    const box: FocusBox = [Infinity, Infinity, -Infinity, -Infinity]
    for (const [lng = 0, lat = 0] of polygon[0] ?? []) {
      box[0] = Math.min(box[0], lng)
      box[1] = Math.min(box[1], lat)
      box[2] = Math.max(box[2], lng)
      box[3] = Math.max(box[3], lat)
    }
    return box
  })
}

// Plus petite emprise contenant tous les polygones, en passant si besoin par la ligne de changement
// de date : elle commence juste après le plus grand intervalle de longitudes vide.
const smallestBox = (boxes: FocusBox[]): FocusBox | null => {
  const sorted = [...boxes].sort((a, b) => a[0] - b[0])
  const first = sorted[0]
  if (!first) return null
  let west = first[0]
  let gap = first[0] + 360 - Math.max(...sorted.map((b) => b[2]))
  let end = first[2]
  for (const box of sorted) {
    if (box[0] - end > gap) {
      gap = box[0] - end
      west = box[0]
    }
    end = Math.max(end, box[2])
  }
  return [
    west,
    Math.min(...sorted.map((b) => b[1])),
    Math.max(...sorted.map((b) => (b[0] < west ? b[2] + 360 : b[2]))),
    Math.max(...sorted.map((b) => b[3]))
  ]
}

export const challengeFocusBox = (
  countries: FeatureCollection,
  focus: { continent?: string; countryId?: string }
): FocusBox | null => {
  const { continent, countryId } = focus
  const known = countryId ? COUNTRY_BOXES[countryId] : continent ? CONTINENT_BOXES[continent] : undefined
  if (known) return known
  if (!countryId && !continent) return null
  // Pays ET continent : la France et les Pays-Bas ont une entité par continent (outre-mer).
  const features = countries.features.filter(
    (f) => (!countryId || f.properties?.id === countryId) && (!continent || f.properties?.continent === continent)
  )
  return smallestBox(features.flatMap((f) => polygonBoxes(f.geometry)))
}
