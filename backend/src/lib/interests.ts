// Liste canonique des centres d'intérêt photographiques proposés aux utilisateurs.
// Les libellés/icônes affichés vivent côté frontend (src/constants/photographyInterests.ts) ;
// seules les clés comptent ici, pour valider ce qui peut être stocké en base.
export const PHOTOGRAPHY_INTERESTS = new Set([
  'voyage',
  'portrait',
  'paysage',
  'architecture',
  'rue',
  'macro',
  'animaliere',
  'astro',
  'culinaire',
  'nuit',
  'sous-marine',
  'montagne',
  'urbaine',
  'plage',
  'noir-et-blanc',
  'drone',
  'evenementiel',
  'minimaliste',
  'mode',
  'nature',
  'sport',
  'mariage',
  'famille',
  'desert',
  'neige',
  'ski',
  'foret',
  'lac-riviere',
  'coucher-de-soleil',
  'monument',
  'festival',
  'marche',
  'oiseaux',
  'jardin',
  'ile',
  'croisiere',
  'camping',
  'velo',
  'moto',
  'voile',
  'aventure',
  'musee',
  'religieux',
  'vignoble',
  'fete',
  'bebe-enfant',
  'animaux-domestiques',
  'cascade',
  'volcan',
  'pont',
  'phare',
  'feu-artifice',
  'bien-etre',
  'ferme',
  'equitation'
])

// Limites des tags (mêmes valeurs côté frontend, constants/tagLimits.ts).
export const MAX_ALBUM_TAGS = 5
export const MAX_PHOTO_TAGS = 10
export const MAX_PHOTO_TAG_LENGTH = 30

// Albums / photos enregistrés avant ces limites : une liste trop longue reste acceptée tant qu'elle
// ne fait que garder ou retirer des tags déjà présents (jamais d'ajout au-delà de la limite).
export function exceedsTagLimit(next: string[], previous: string[], max: number): boolean {
  if (next.length <= max) return false
  const kept = new Set(previous)
  return !next.every((tag) => kept.has(tag))
}

const toTagList = (value: unknown): string[] => {
  if (Array.isArray(value)) return value.filter((v): v is string => typeof v === 'string')
  if (typeof value === 'string') {
    try {
      return toTagList(JSON.parse(value))
    } catch {
      return []
    }
  }
  return []
}

// Tags libres d'une photo : minuscules, espaces nettoyés, sans doublon ; au plus MAX_PHOTO_TAGS tags
// de MAX_PHOTO_TAG_LENGTH caractères (un tag déjà présent sur la photo garde sa longueur).
export function sanitizePhotoTags(value: unknown, previousValue: unknown): { tags: string[] } | { error: string } {
  if (!Array.isArray(value) || !value.every((v) => typeof v === 'string')) return { error: 'Tags invalides' }
  const previous = toTagList(previousValue)
  const tags = [...new Set(value.map((t) => t.trim().replace(/\s+/g, ' ').toLowerCase()).filter(Boolean))]
  const tooLong = tags.find((t) => t.length > MAX_PHOTO_TAG_LENGTH && !previous.includes(t))
  if (tooLong) {
    return { error: `Un tag ne peut pas dépasser ${MAX_PHOTO_TAG_LENGTH} caractères (« ${tooLong.slice(0, MAX_PHOTO_TAG_LENGTH)}… »)` }
  }
  if (exceedsTagLimit(tags, previous, MAX_PHOTO_TAGS)) {
    return { error: `${MAX_PHOTO_TAGS} tags maximum par photo` }
  }
  return { tags }
}

export function sanitizeInterests(value: unknown): string[] | null {
  if (!Array.isArray(value)) return null
  const deduped = [...new Set(value)]
  if (!deduped.every((v) => typeof v === 'string' && PHOTOGRAPHY_INTERESTS.has(v))) return null
  return deduped
}
