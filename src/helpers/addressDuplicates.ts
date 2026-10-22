// Même lieu dans une liste d'adresses partagée : chacun ajoute ses propres adresses (une ligne de
// `addresses` par utilisateur), deux membres peuvent donc ajouter chacun « leur » fiche du même
// restaurant. Deux adresses désignent le même lieu si elles ont le même lien Google Maps, ou si
// elles sont à moins de 100 m l'une de l'autre avec un nom semblable.
// Copie de backend/src/lib/addressDuplicates.ts (qui fait foi et refuse le doublon) : sert à
// griser ces adresses dans « Ajouter depuis mon répertoire » (ModalAddAddressesToList.vue).

export interface DuplicateCandidate {
  title: string
  latitude: number
  longitude: number
  googleMapsLink?: string | null
}

export const SAME_PLACE_MAX_METERS = 100

export const normalizePlaceName = (title: string) =>
  title
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()

const normalizeLink = (link?: string | null) => (link ?? '').trim().replace(/^https?:\/\//, '').replace(/\/+$/, '').toLowerCase()

export const distanceMeters = (a: DuplicateCandidate, b: DuplicateCandidate) => {
  const R = 6371000
  const toRad = (d: number) => (d * Math.PI) / 180
  const dLat = toRad(b.latitude - a.latitude)
  const dLng = toRad(b.longitude - a.longitude)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.latitude)) * Math.cos(toRad(b.latitude)) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}

const similarNames = (a: string, b: string) => {
  const x = normalizePlaceName(a)
  const y = normalizePlaceName(b)
  if (!x || !y) return false
  if (x === y) return true
  // « Da Enzo » / « Da Enzo al 29 » : l'un contient l'autre (au moins 4 caractères).
  const [short, long] = x.length <= y.length ? [x, y] : [y, x]
  return short.length >= 4 && long.includes(short)
}

export const isSamePlace = (a: DuplicateCandidate, b: DuplicateCandidate) => {
  const linkA = normalizeLink(a.googleMapsLink)
  if (linkA && linkA === normalizeLink(b.googleMapsLink)) return true
  const hasCoords = (p: DuplicateCandidate) => !!p.latitude && !!p.longitude
  if (!hasCoords(a) || !hasCoords(b)) return false
  return distanceMeters(a, b) <= SAME_PLACE_MAX_METERS && similarNames(a.title, b.title)
}
