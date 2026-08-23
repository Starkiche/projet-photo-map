import type { Request, Response } from 'express'

// Nominatim (OpenStreetMap) — politique d'usage : https://operations.osmfoundation.org/policies/nominatim/
// Max 1 requête/seconde ET un User-Agent identifiant l'appli. Le débit est throttlé ici de façon
// globale (tous les utilisateurs confondus, pas juste un debounce par utilisateur côté frontend,
// qui ne suffirait pas à garantir la limite globale si plusieurs personnes cherchent en même temps).
const NOMINATIM_URL = 'https://nominatim.openstreetmap.org/search'
const USER_AGENT = 'PhotoMap/1.0 (contact: photomapdev@proton.me)'
const MIN_INTERVAL_MS = 1100 // marge de sécurité au-dessus de la limite officielle de 1 req/s

let throttleChain: Promise<unknown> = Promise.resolve()
let lastCallAt = 0

function throttled<T>(fn: () => Promise<T>): Promise<T> {
  const run = throttleChain.then(async () => {
    const wait = Math.max(0, MIN_INTERVAL_MS - (Date.now() - lastCallAt))
    if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait))
    lastCallAt = Date.now()
    return fn()
  })
  // La chaîne continue même si cet appel échoue, sans propager son erreur aux appels suivants.
  throttleChain = run.then(
    () => undefined,
    () => undefined
  )
  return run
}

interface NominatimAddress {
  house_number?: string
  road?: string
  city?: string
  town?: string
  village?: string
  municipality?: string
  postcode?: string
  country?: string
}

interface NominatimResult {
  name?: string
  display_name: string
  lat: string
  lon: string
  category: string
  type: string
  address: NominatimAddress
}

// Correspondance best-effort tag OSM (category:type) -> un des 18 types d'adresse de l'app.
// Volontairement incomplet : mieux vaut ne rien cocher (l'utilisateur choisit à la main) qu'un
// mauvais type deviné. Valeurs alignées sur ADRESSE_TYPE (src/views/adressesPage/interfaces/IAdresseType.ts
// côté frontend) mais dupliquées ici en dur plutôt qu'importées : le backend ne partage pas de
// types avec le frontend Vue dans ce projet.
const OSM_TYPE_MAP: Record<string, string> = {
  'amenity:restaurant': 'Restaurant',
  'amenity:fast_food': 'Fast-Food',
  'amenity:bar': 'Bar',
  'amenity:pub': 'Bar',
  'amenity:cafe': 'Café',
  'amenity:nightclub': 'Club',
  'amenity:ice_cream': 'Glacier',
  'amenity:spa': 'Spa',
  'tourism:museum': 'Musée',
  'tourism:attraction': 'A visiter',
  'tourism:viewpoint': 'A visiter',
  'tourism:hotel': 'Hotel',
  'tourism:guest_house': 'Hotel',
  'shop:bakery': 'Boulangerie',
  'shop:pastry': 'Patisserie',
  'shop:confectionery': 'Patisserie',
  'shop:ice_cream': 'Glacier',
  'leisure:park': 'Parc',
  'leisure:spa': 'Spa',
  'leisure:dance': 'Bar dansant',
  'natural:beach': 'Plage',
  'place:city': 'Ville/Village',
  'place:town': 'Ville/Village',
  'place:village': 'Ville/Village',
  'place:hamlet': 'Ville/Village',
  'boundary:administrative': 'Ville/Village'
}

function guessType(category: string, type: string): string[] {
  const mapped = OSM_TYPE_MAP[`${category}:${type}`]
  if (mapped) return [mapped]
  if (category === 'shop') return ['Magasin']
  return []
}

function buildLocationName(address: NominatimAddress, displayName: string): string {
  const street = [address.house_number, address.road].filter(Boolean).join(' ')
  const cityLabel = address.city || address.town || address.village || address.municipality || ''
  const cityPart = [address.postcode, cityLabel].filter(Boolean).join(' ')
  const combined = [street, cityPart].filter(Boolean).join(', ')
  return combined || displayName
}

export const geocodeRoutes = {
  search: async (req: Request, res: Response): Promise<void> => {
    const query = typeof req.query.q === 'string' ? req.query.q.trim() : ''
    if (query.length < 3) {
      res.json([])
      return
    }
    try {
      const results = await throttled(async () => {
        const url = new URL(NOMINATIM_URL)
        url.searchParams.set('q', query)
        url.searchParams.set('format', 'jsonv2')
        url.searchParams.set('addressdetails', '1')
        url.searchParams.set('accept-language', 'fr')
        url.searchParams.set('limit', '5')
        const response = await fetch(url, { headers: { 'User-Agent': USER_AGENT } })
        if (!response.ok) throw new Error(`Nominatim error: ${response.status}`)
        return (await response.json()) as NominatimResult[]
      })

      res.json(
        results.map((r) => ({
          title: r.name || r.display_name.split(',')[0]?.trim() || query,
          locationName: buildLocationName(r.address, r.display_name),
          city: r.address.city || r.address.town || r.address.village || r.address.municipality || undefined,
          country: r.address.country || '',
          latitude: parseFloat(r.lat),
          longitude: parseFloat(r.lon),
          typeOfAdress: guessType(r.category, r.type)
        }))
      )
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error)
      console.error(`[Geocode] ❌ Error searching "${query}": ${errorMessage}`)
      res.status(502).json({ error: 'Erreur lors de la recherche du lieu' })
    }
  }
}
