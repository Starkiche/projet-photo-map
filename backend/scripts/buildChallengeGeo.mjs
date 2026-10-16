// Génère les données géographiques du Défi à partir des frontières Natural Earth 1:50m
// (ne_50m_admin_0_countries.geojson, https://github.com/nvkelso/natural-earth-vector, domaine public).
//
//   node scripts/buildChallengeGeo.mjs <ne_50m_admin_0_countries.geojson>
//
// Produit :
// - backend/src/data/challenge/countries.json : pays (code, nom français, continent, voisins) +
//   géométrie, pour le calcul serveur (pays / continent d'une photo, pays limitrophes) ;
// - public/challenge/countries.geojson (frontend) : mêmes pays sans les voisins, pour la carte du jeu
//   (affichage et clic sur un pays).
// Coordonnées arrondies à 3 décimales (~100 m) pour alléger les fichiers.
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const here = path.dirname(fileURLToPath(import.meta.url))
const input = process.argv[2]
if (!input) {
  console.error('Usage : node scripts/buildChallengeGeo.mjs <ne_50m_admin_0_countries.geojson>')
  process.exit(1)
}
const source = JSON.parse(fs.readFileSync(input, 'utf8'))

// Territoires fusionnés dans un autre pays (demande explicite) : Israël n'est pas sélectionnable,
// son territoire fait partie de la Palestine (même entité sur la carte, même pays pour les réponses).
const MERGED_INTO = { ISR: 'PSX' }
for (const [fromId, intoId] of Object.entries(MERGED_INTO)) {
  const from = source.features.find((f) => f.properties.ADM0_A3 === fromId)
  const into = source.features.find((f) => f.properties.ADM0_A3 === intoId)
  if (!from || !into) continue
  const polygonsOf = (geometry) => (geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates)
  into.geometry = { type: 'MultiPolygon', coordinates: [...polygonsOf(into.geometry), ...polygonsOf(from.geometry)] }
  source.features = source.features.filter((f) => f !== from)
}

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
const partContinent = (countryId, countryContinent, polygon) => {
  if (!OVERSEAS_COUNTRIES.includes(countryId)) return countryContinent
  const ring = polygon[0]
  const lng = ring.reduce((sum, [x]) => sum + x, 0) / ring.length
  const lat = ring.reduce((sum, [, y]) => sum + y, 0) / ring.length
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
  const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates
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
  const polys = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates
  for (const poly of polys) for (const ring of poly) for (const [x, y] of ring) cb(x, y)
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

const backendOut = path.resolve(here, '../src/data/challenge/countries.json')
const frontendOut = path.resolve(here, '../../public/challenge/countries.geojson')
fs.mkdirSync(path.dirname(backendOut), { recursive: true })
fs.mkdirSync(path.dirname(frontendOut), { recursive: true })

fs.writeFileSync(
  backendOut,
  JSON.stringify(
    countries.map((c, i) => ({
      id: c.id,
      name: c.name,
      continent: c.continent,
      neighbors: [...neighbors[i]].map((n) => countries[n].id).sort(),
      partContinents: c.partContinents,
      geometry: c.geometry
    }))
  )
)
fs.writeFileSync(
  frontendOut,
  JSON.stringify({
    type: 'FeatureCollection',
    // Un pays dont des parties sont sur d'autres continents (outre-mer) est découpé en une entité
    // par continent (même id de pays) : cliquer sur la Réunion allume l'Afrique, pas l'Europe.
    features: countries.flatMap((c) => {
      const polygons = c.geometry.type === 'Polygon' ? [c.geometry.coordinates] : c.geometry.coordinates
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
console.log(`${countries.length} pays → ${backendOut} (${fs.statSync(backendOut).size} o), ${frontendOut} (${fs.statSync(frontendOut).size} o)`)
