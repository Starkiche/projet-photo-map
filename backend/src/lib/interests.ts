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

export function sanitizeInterests(value: unknown): string[] | null {
  if (!Array.isArray(value)) return null
  const deduped = [...new Set(value)]
  if (!deduped.every((v) => typeof v === 'string' && PHOTOGRAPHY_INTERESTS.has(v))) return null
  return deduped
}
