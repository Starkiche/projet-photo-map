import pool from '../db.js'

// Rangement de la bibliothèque d'albums (page /u/:username/albums) : une liste d'étages, chacun avec
// son étiquette et ce qui y est posé, dans l'ordre, sur une seule rangée qu'on fait défiler : des
// albums (leur id) et des objets (une clé). Objets gagnés, uniques : `badge:<catégorie>` (médaille),
// `cup:<succès>` (coupe du Défi), `earn:globe|camera|suitcase` (tirés des statistiques du profil).
// Objets de déco, réservés au premium et posables plusieurs fois : `deco:<type>-<suffixe>` et
// `frame:<id photo>-<suffixe>` (cadre avec une de ses photos) — supprimés à la fin du premium. Un
// seul document JSON par utilisateur (users.library_layout) ; absent = rangement par défaut, calculé
// côté client. Un album absent du document est affiché dans « Non rangés », un objet gagné absent
// n'est pas exposé ; un id ou une clé inconnus (album supprimé, badge pas encore obtenu) sont
// ignorés à l'affichage. Routes : routes/library.ts.
export type LibraryItem = number | string
export interface LibraryShelf {
  id: string
  label: string
  items: LibraryItem[]
}
export interface LibraryLayout {
  shelves: LibraryShelf[]
}

export const LIBRARY_LIMITS = { shelves: 80, labelLength: 40, items: 5000 }
const ID_RE = /^[\w-]{1,40}$/
const OBJECT_RE = /^(?:(?:badge|cup|earn):[a-z0-9_]{1,30}|deco:[a-z]{1,20}-[a-z0-9]{1,12}|frame:[1-9]\d{0,9}-[a-z0-9]{1,12})$/i

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
export const isAlbumId = (item: LibraryItem): item is number => typeof item === 'number'
export const isPremiumObject = (item: LibraryItem) => typeof item === 'string' && (item.startsWith('deco:') || item.startsWith('frame:'))
export const framePhotoId = (item: LibraryItem): number | null => {
  const match = typeof item === 'string' ? /^frame:(\d+)-/.exec(item) : null
  return match ? Number(match[1]) : null
}
export const framePhotoIds = (layout: LibraryLayout) => [
  ...new Set(layout.shelves.flatMap((s) => s.items.map(framePhotoId).filter((id): id is number => id !== null)))
]
export const hasPremiumObjects = (layout: LibraryLayout) => layout.shelves.some((s) => s.items.some(isPremiumObject))

// Garde les éléments qui passent `keep` ; `dropEmpty` retire ensuite les étages devenus vides (vue
// visiteur : leur étiquette ne doit pas apparaître).
export const keepItems = (layout: LibraryLayout, keep: (item: LibraryItem) => boolean, dropEmpty: boolean): LibraryLayout => ({
  shelves: layout.shelves
    .map((shelf) => ({ ...shelf, items: shelf.items.filter(keep) }))
    .filter((shelf) => !dropEmpty || shelf.items.length)
})
export const withoutPremiumObjects = (layout: LibraryLayout) => keepItems(layout, (item) => !isPremiumObject(item), false)

// Anciens formats : étages découpés en sections (abandonné le 2026-11-09, chaque section devient un
// étage), étages à plusieurs lignes d'albums (abandonné le 2026-11-17, lignes mises bout à bout), puis
// `albums` seuls (remplacé par `items` le 2026-11-19, avec les objets).
const flattenLegacyShelves = (shelves: unknown[]): unknown[] =>
  shelves.flatMap((shelf) => (isRecord(shelf) && Array.isArray(shelf.sections) ? shelf.sections : [shelf]))
const itemsOf = (shelf: Record<string, unknown>): unknown => {
  if (Array.isArray(shelf.items)) return shelf.items
  if (Array.isArray(shelf.albums)) return shelf.albums
  if (Array.isArray(shelf.rows) && shelf.rows.every(Array.isArray)) return (shelf.rows as unknown[][]).flat()
  return undefined
}

// Valide et nettoie le document reçu : null si sa forme est invalide. Les étiquettes sont coupées,
// un album ou un objet présent deux fois n'est gardé qu'à sa première place.
export function sanitizeLibraryLayout(input: unknown): LibraryLayout | null {
  if (!isRecord(input) || !Array.isArray(input.shelves)) return null
  const rawShelves = flattenLegacyShelves(input.shelves)
  if (rawShelves.length > LIBRARY_LIMITS.shelves) return null
  const seenItems = new Set<LibraryItem>()
  const seenIds = new Set<string>()
  const shelves: LibraryShelf[] = []
  for (const raw of rawShelves) {
    if (!isRecord(raw) || typeof raw.id !== 'string' || !ID_RE.test(raw.id) || seenIds.has(raw.id)) return null
    const rawItems = itemsOf(raw)
    if (typeof raw.label !== 'string' || !Array.isArray(rawItems)) return null
    seenIds.add(raw.id)
    const items: LibraryItem[] = []
    for (const item of rawItems) {
      const isAlbum = Number.isInteger(item) && (item as number) > 0
      const isObject = typeof item === 'string' && OBJECT_RE.test(item)
      if (!isAlbum && !isObject) return null
      if (seenItems.has(item as LibraryItem)) continue
      seenItems.add(item as LibraryItem)
      items.push(item as LibraryItem)
    }
    if (seenItems.size > LIBRARY_LIMITS.items) return null
    shelves.push({ id: raw.id, label: raw.label.trim().slice(0, LIBRARY_LIMITS.labelLength), items })
  }
  return { shelves }
}

// Fin du premium (lib/plans.ts, endPremium) : la déco (plantes, longues-vues, cadres) est retirée du
// rangement enregistré. Le reste (albums, objets gagnés, étages, même vides) ne bouge pas.
export async function removePremiumDecoration(userId: number): Promise<void> {
  const { rows } = await pool.query<{ library_layout: unknown }>('SELECT library_layout FROM users WHERE id = $1', [userId])
  const layout = rows[0]?.library_layout ? sanitizeLibraryLayout(rows[0].library_layout) : null
  if (!layout || !hasPremiumObjects(layout)) return
  await pool.query('UPDATE users SET library_layout = $2 WHERE id = $1', [userId, JSON.stringify(withoutPremiumObjects(layout))])
}
