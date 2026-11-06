import { exceedsTagLimit, MAX_PHOTO_TAG_LENGTH, MAX_PHOTO_TAGS } from './interests.js'

// Règles des tags appliquées à plusieurs photos d'un coup (routes/photoTags.ts) : ajout / retrait en
// lot, renommage et suppression d'un tag sur toute la photothèque. Mêmes règles que pour une seule
// photo (sanitizePhotoTags) : minuscules, espaces nettoyés, 10 tags et 30 caractères au plus, et une
// photo de la vitrine garde toujours au moins un tag.

export const normalizeTag = (tag: string): string => tag.trim().replace(/\s+/g, ' ').toLowerCase()

// Liste de tags reçue du client : nettoyée, sans doublon, chacun de 30 caractères au plus.
export function parseTagList(value: unknown): { tags: string[] } | { error: string } {
  if (value === undefined) return { tags: [] }
  if (!Array.isArray(value) || !value.every((v) => typeof v === 'string')) return { error: 'Tags invalides' }
  const tags = [...new Set(value.map(normalizeTag).filter(Boolean))]
  const tooLong = tags.find((t) => t.length > MAX_PHOTO_TAG_LENGTH)
  if (tooLong) {
    return { error: `Un tag ne peut pas dépasser ${MAX_PHOTO_TAG_LENGTH} caractères (« ${tooLong.slice(0, MAX_PHOTO_TAG_LENGTH)}… »)` }
  }
  return { tags }
}

export type TagChangeResult =
  | { status: 'unchanged' }
  | { status: 'updated'; tags: string[] }
  | { status: 'skipped'; reason: 'full' | 'featured' }

// Ajoute / retire des tags sur une photo : les tags ajoutés vont à la fin, dans l'ordre reçu. Une
// photo qui dépasserait 10 tags, ou une photo de la vitrine qui n'en aurait plus, est laissée telle
// quelle (le reste du lot est appliqué).
export function applyTagChanges(current: string[], add: string[], remove: string[], featured: boolean): TagChangeResult {
  const removed = new Set(remove)
  const next = current.filter((t) => !removed.has(t))
  for (const tag of add) if (!next.includes(tag)) next.push(tag)
  if (next.length === current.length && next.every((t, i) => t === current[i])) return { status: 'unchanged' }
  if (exceedsTagLimit(next, current, MAX_PHOTO_TAGS)) return { status: 'skipped', reason: 'full' }
  if (featured && next.length === 0) return { status: 'skipped', reason: 'featured' }
  return { status: 'updated', tags: next }
}

// Renomme un tag sur une photo (à sa place) ; s'il existait déjà sous le nouveau nom, les deux sont
// fusionnés (un seul exemplaire, à la place du premier).
export function renameTagInList(current: string[], from: string, to: string): string[] {
  const next: string[] = []
  for (const tag of current) {
    const value = tag === from ? to : tag
    if (!next.includes(value)) next.push(value)
  }
  return next
}

// Tags JSON stockés en base (jsonb, ou texte JSON pour les très anciennes lignes) → tableau.
export function storedTags(value: unknown): string[] {
  if (Array.isArray(value)) return value.filter((v): v is string => typeof v === 'string')
  if (typeof value === 'string') {
    try {
      return storedTags(JSON.parse(value))
    } catch {
      return []
    }
  }
  return []
}
