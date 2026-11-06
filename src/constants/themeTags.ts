// Thème d'album (clé de PHOTOGRAPHY_INTERESTS) → tag de photo proposé en suggestion : un mot simple,
// avec ses accents, plutôt que le libellé du thème (« Plage & mer », « Photo de voyage »).
const THEME_TAGS: Record<string, string> = {
  rue: 'street photo',
  animaliere: 'animaux',
  astro: 'étoiles',
  culinaire: 'cuisine',
  'sous-marine': 'sous l’eau',
  urbaine: 'ville',
  evenementiel: 'concert',
  minimaliste: 'minimaliste',
  desert: 'désert',
  foret: 'forêt',
  'lac-riviere': 'lac',
  marche: 'marché',
  ile: 'île',
  velo: 'vélo',
  musee: 'musée',
  religieux: 'église',
  'bebe-enfant': 'enfants',
  'animaux-domestiques': 'animaux',
  'feu-artifice': 'feu d’artifice',
  'bien-etre': 'bien-être',
  equitation: 'équitation',
  evenement: 'événement'
}

export const themeTag = (themeKey: string): string => THEME_TAGS[themeKey] ?? themeKey.replace(/-/g, ' ')
