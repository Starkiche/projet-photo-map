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
  'nature'
])

export function sanitizeInterests(value: unknown): string[] | null {
  if (!Array.isArray(value)) return null
  const deduped = [...new Set(value)]
  if (!deduped.every((v) => typeof v === 'string' && PHOTOGRAPHY_INTERESTS.has(v))) return null
  return deduped
}
