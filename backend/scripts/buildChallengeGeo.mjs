// Génère les données géographiques du Défi à partir des frontières Natural Earth
// (https://github.com/nvkelso/natural-earth-vector, domaine public) :
//
//   node scripts/buildChallengeGeo.mjs <ne_50m_admin_0_countries.geojson> <ne_10m_admin_0_countries.geojson>
//
// Produit :
// - public/challenge/countries.geojson (frontend) : pays au 1:50m (léger), pour la carte du jeu
//   (affichage et clic sur un pays) ;
// - backend/data/challenge/countries.json : pays (code, nom français, continent, voisins) + frontières
//   au 1:10m, pour le calcul serveur du pays d'une photo. Le 1:50m ne place un point que tous les
//   5 à 10 km : dans les frontières en zigzag (Pyrénées…), une photo prise en France tombait en
//   Espagne. Ce calcul ne tourne qu'au tirage du jour : le tracé plus fin ne ralentit pas le jeu.
//   Fichier lu au démarrage (lib/challengeGeo.ts), pas importé : trop gros pour le typage de tsc.
//
// Mêmes pays dans les deux fichiers (ceux du 1:50m) : les petites entités propres au 1:10m (base de
// Guantánamo, Baïkonour, Gibraltar…) sont rattachées au pays du 1:50m qui les contient (ou le plus
// proche), comme sur la carte ; les îlots isolés (récifs, bancs) sont ignorés (photo rattachée au
// pays le plus proche).
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const here = path.dirname(fileURLToPath(import.meta.url))
const [input50, input10] = process.argv.slice(2)
if (!input50 || !input10) {
  console.error(
    'Usage : node scripts/buildChallengeGeo.mjs <ne_50m_admin_0_countries.geojson> <ne_10m_admin_0_countries.geojson>'
  )
  process.exit(1)
}
const source = JSON.parse(fs.readFileSync(input50, 'utf8'))
const source10 = JSON.parse(fs.readFileSync(input10, 'utf8'))

const polygonsOf = (geometry) => (geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates)

// Territoires fusionnés dans un autre pays (demande explicite) : Israël n'est pas sélectionnable,
// son territoire fait partie de la Palestine (même entité sur la carte, même pays pour les réponses).
const MERGED_INTO = { ISR: 'PSX' }
const mergeTerritories = (collection) => {
  for (const [fromId, intoId] of Object.entries(MERGED_INTO)) {
    const from = collection.features.find((f) => f.properties.ADM0_A3 === fromId)
    const into = collection.features.find((f) => f.properties.ADM0_A3 === intoId)
    if (!from || !into) continue
    into.geometry = { type: 'MultiPolygon', coordinates: [...polygonsOf(into.geometry), ...polygonsOf(from.geometry)] }
    collection.features = collection.features.filter((f) => f !== from)
  }
}
mergeTerritories(source)
mergeTerritories(source10)

// 6 continents du jeu. Natural Earth classe quelques territoires en "Seven seas (open ocean)" :
// rattachés via leur région ONU. La Turquie est rattachée à l'Europe (choix validé), comme la
// Russie (déjà en Europe chez Natural Earth). L'Antarctique n'est dans aucun continent du jeu.
const CONTINENTS = { Africa: 'AF', Asia: 'AS', Europe: 'EU', 'North America': 'NA', 'South America': 'SA', Oceania: 'OC' }
const OVERRIDES = { TUR: 'EU' }
const continentOf = (p) => {
  if (OVERRIDES[p.ADM0_A3]) return OVERRIDES[p.ADM0_A3]
  if (CONTINENTS[p.CONTINENT]) return CONTINENTS[p.CONTINENT]
  if (p.CONTINENT === 'Seven seas (open ocean)') {
    if (p.REGION_UN === 'Americas') return p.SUBREGION === 'South America' ? 'SA' : 'NA'
    return CONTINENTS[p.REGION_UN] ?? null
  }
  return null
}

// Territoires d'outre-mer rangés par Natural Earth dans le même polygone que leur métropole : chaque
// partie éloignée reçoit le continent où elle se trouve réellement (une photo à la Réunion = Afrique,
// en Guyane = Amérique du Sud, aux Antilles = Amérique du Nord). Seuls la France et les Pays-Bas sont
// concernés ; Hawaï (États-Unis) ou les Canaries (Espagne) restent sur le continent de leur pays,
// comme on l'entend d'habitude.
const OVERSEAS_COUNTRIES = ['FRA', 'NLD']
const ringCenter = (ring) => [
  ring.reduce((sum, [x]) => sum + x, 0) / ring.length,
  ring.reduce((sum, [, y]) => sum + y, 0) / ring.length
]
const partContinent = (countryId, countryContinent, polygon) => {
  if (!OVERSEAS_COUNTRIES.includes(countryId)) return countryContinent
  const [lng, lat] = ringCenter(polygon[0])
  if (lng < -30) return lat < 9 ? 'SA' : 'NA'
  if (lng > 30 && lat < 0) return 'AF'
  return countryContinent
}

const round = (n) => Math.round(n * 1000) / 1000
const roundCoords = (c) => (typeof c[0] === 'number' ? [round(c[0]), round(c[1])] : c.map(roundCoords))

const countries = source.features.map((f) => {
  const id = f.properties.ADM0_A3
  const continent = continentOf(f.properties)
  const geometry = { type: f.geometry.type, coordinates: roundCoords(f.geometry.coordinates) }
  const polygons = polygonsOf(geometry)
  return {
    id,
    name: f.properties.NAME_FR || f.properties.NAME,
    continent,
    geometry,
    // Continent de chaque polygone (même ordre que la géométrie), cf. partContinent.
    partContinents: polygons.map((polygon) => partContinent(id, continent, polygon))
  }
})

// Pays limitrophes : deux pays sont voisins si leurs frontières ont des sommets à moins de ~2 km
// (les frontières communes de Natural Earth partagent leurs sommets). Grille de 0,05° pour ne
// comparer que des sommets proches.
const CELL = 0.05
const TOLERANCE = 0.02
const grid = new Map()
const eachVertex = (geometry, cb) => {
  for (const poly of polygonsOf(geometry)) for (const ring of poly) for (const [x, y] of ring) cb(x, y)
}
countries.forEach((c, index) => {
  eachVertex(c.geometry, (x, y) => {
    const key = `${Math.floor(x / CELL)}:${Math.floor(y / CELL)}`
    if (!grid.has(key)) grid.set(key, [])
    grid.get(key).push([x, y, index])
  })
})
const neighbors = countries.map(() => new Set())
for (const [key, points] of grid) {
  const [cx, cy] = key.split(':').map(Number)
  const nearby = []
  for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) nearby.push(...(grid.get(`${cx + dx}:${cy + dy}`) ?? []))
  for (const [x, y, a] of points) {
    for (const [x2, y2, b] of nearby) {
      if (a === b || neighbors[a].has(b)) continue
      if (Math.abs(x - x2) <= TOLERANCE && Math.abs(y - y2) <= TOLERANCE) {
        neighbors[a].add(b)
        neighbors[b].add(a)
      }
    }
  }
}

// ─── Frontières fines (1:10m) pour le serveur ──────────────────────────────────────────────
const inRing = (lng, lat, ring) => {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]
    const [xj, yj] = ring[j]
    if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}
const inPolygon = (lng, lat, polygon) => inRing(lng, lat, polygon[0]) && !polygon.slice(1).some((h) => inRing(lng, lat, h))

const fine = new Map(countries.map((c) => [c.id, []]))
const attached = []
const dropped = []
for (const f of source10.features) {
  const id = f.properties.ADM0_A3
  if (fine.has(id)) {
    fine.get(id).push(...polygonsOf(f.geometry))
    continue
  }
  // Entité propre au 1:10m : rattachée au pays du 1:50m qui contient le centre de sa plus grande partie.
  const parts = polygonsOf(f.geometry)
  const largest = parts.reduce((a, b) => (b[0].length > a[0].length ? b : a))
  const [lng, lat] = ringCenter(largest[0])
  // À défaut (entité côtière : Gibraltar, Guantánamo), le pays dont un sommet est à moins de ~20 km.
  const nearest = () => {
    let best = null
    let bestDist = 0.2
    for (const c of countries) {
      eachVertex(c.geometry, (x, y) => {
        const dist = Math.hypot(x - lng, y - lat)
        if (dist < bestDist) [best, bestDist] = [c, dist]
      })
    }
    return best
  }
  const host = countries.find((c) => polygonsOf(c.geometry).some((polygon) => inPolygon(lng, lat, polygon))) ?? nearest()
  if (host) {
    fine.get(host.id).push(...parts)
    attached.push(`${f.properties.NAME} → ${host.id}`)
  } else dropped.push(f.properties.NAME)
}
const missing = countries.filter((c) => !fine.get(c.id).length).map((c) => c.id)
if (missing.length) {
  console.error(`Pays absents du 1:10m : ${missing.join(', ')}`)
  process.exit(1)
}

// Anneau aplati en entiers (degrés × 10 000, ~10 m) : [lng0, lat0, lng1, lat1, …]. Bien plus
// compact une fois chargé qu'un tableau de paires.
const SCALE = 10000
const flatRing = (ring) => ring.flatMap(([x, y]) => [Math.round(x * SCALE), Math.round(y * SCALE)])

const backendOut = path.resolve(here, '../data/challenge/countries.json')
const frontendOut = path.resolve(here, '../../public/challenge/countries.geojson')
fs.mkdirSync(path.dirname(backendOut), { recursive: true })
fs.mkdirSync(path.dirname(frontendOut), { recursive: true })

fs.writeFileSync(
  backendOut,
  JSON.stringify({
    scale: SCALE,
    countries: countries.map((c, i) => ({
      id: c.id,
      name: c.name,
      continent: c.continent,
      neighbors: [...neighbors[i]].map((n) => countries[n].id).sort(),
      // Parties du pays : continent de la partie + anneaux (contour extérieur puis trous).
      parts: fine.get(c.id).map((polygon) => ({
        continent: partContinent(c.id, c.continent, polygon),
        rings: polygon.map(flatRing)
      }))
    }))
  })
)
fs.writeFileSync(
  frontendOut,
  JSON.stringify({
    type: 'FeatureCollection',
    // Un pays dont des parties sont sur d'autres continents (outre-mer) est découpé en une entité
    // par continent (même id de pays) : cliquer sur la Réunion allume l'Afrique, pas l'Europe.
    features: countries.flatMap((c) => {
      const polygons = polygonsOf(c.geometry)
      const groups = new Map()
      polygons.forEach((polygon, i) => {
        const continent = c.partContinents[i]
        if (!groups.has(continent)) groups.set(continent, [])
        groups.get(continent).push(polygon)
      })
      return [...groups].map(([continent, parts]) => ({
        type: 'Feature',
        properties: { id: c.id, name: c.name, continent },
        geometry: parts.length === 1 ? { type: 'Polygon', coordinates: parts[0] } : { type: 'MultiPolygon', coordinates: parts }
      }))
    })
  })
)
console.log(`Rattachés : ${attached.join(', ') || 'aucun'}`)
console.log(`Ignorés : ${dropped.join(', ') || 'aucun'}`)
console.log(
  `${countries.length} pays → ${backendOut} (${fs.statSync(backendOut).size} o), ${frontendOut} (${fs.statSync(frontendOut).size} o)`
)
