import { MAX_PHOTO_TAG_LENGTH } from '@/constants/tagLimits'

// Tag tel qu'enregistré (mêmes règles que le backend, lib/photoTags.ts) : espaces nettoyés, minuscules.
export const normalizeTag = (tag: string): string => tag.trim().replace(/\s+/g, ' ').toLowerCase()

// Clé de comparaison « à peu près le même tag » : sans accents, tirets, apostrophes ni pluriel en
// fin de mot (« Plages » ≈ « plage », « été » ≈ « ete », « coucher-de-soleil » ≈ « coucher de soleil »).
export const tagKey = (tag: string): string =>
  normalizeTag(tag)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[-_'’.]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .map((word) => (word.length > 3 ? word.replace(/(s|x)$/, '') : word))
    .join(' ')

// Tag déjà connu qui ressemble à celui-ci sans être identique (pour proposer de l'utiliser à la place).
export const findSimilarTag = (tag: string, known: Iterable<string>): string | null => {
  const value = normalizeTag(tag)
  const key = tagKey(value)
  if (!key) return null
  for (const candidate of known) {
    if (candidate !== value && tagKey(candidate) === key) return candidate
  }
  return null
}

// Tags connus qui correspondent à la saisie : ceux qui commencent par elle d'abord, puis ceux qui la
// contiennent (accents ignorés), les plus utilisés en premier dans chaque groupe.
export const matchTags = <T extends { tag: string; count: number }>(query: string, known: T[], limit = 6): T[] => {
  const q = tagKey(query)
  if (!q) return []
  const starts: T[] = []
  const contains: T[] = []
  for (const item of known) {
    const key = tagKey(item.tag)
    if (key.startsWith(q)) starts.push(item)
    else if (key.includes(q)) contains.push(item)
  }
  const byCount = (a: T, b: T) => b.count - a.count || a.tag.localeCompare(b.tag, 'fr')
  return [...starts.sort(byCount), ...contains.sort(byCount)].slice(0, limit)
}

// Saisie découpée en tags : une virgule ou un point-virgule sépare deux tags (pas les espaces).
export const splitTagInput = (text: string): string[] => text.split(/[,;]/).map(normalizeTag).filter(Boolean)

export const isTagTooLong = (tag: string) => tag.length > MAX_PHOTO_TAG_LENGTH
