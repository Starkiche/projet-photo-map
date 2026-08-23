import {
  mdiAccountBoxOutline,
  mdiAirplane,
  mdiBeach,
  mdiCityVariant,
  mdiCityVariantOutline,
  mdiFlowerOutline,
  mdiFoodForkDrink,
  mdiHiking,
  mdiImageFilterBlackWhite,
  mdiImageFilterHdrOutline,
  mdiMagnifyPlusOutline,
  mdiMusic,
  mdiPaw,
  mdiQuadcopter,
  mdiShapeOutline,
  mdiSwim,
  mdiTelescope,
  mdiTshirtCrewOutline,
  mdiWalk,
  mdiWeatherNight
} from '@mdi/js'

export interface IPhotographyInterest {
  value: string
  label: string
  icon: string
}

// Liste canonique des centres d'intérêt photographiques, alignée avec
// backend/src/lib/interests.ts (mêmes clés `value`).
export const PHOTOGRAPHY_INTERESTS: IPhotographyInterest[] = [
  { value: 'voyage', label: 'Photo de voyage', icon: mdiAirplane },
  { value: 'portrait', label: 'Portrait', icon: mdiAccountBoxOutline },
  { value: 'paysage', label: 'Paysage', icon: mdiImageFilterHdrOutline },
  { value: 'architecture', label: 'Architecture', icon: mdiCityVariantOutline },
  { value: 'rue', label: 'Photographie de rue', icon: mdiWalk },
  { value: 'macro', label: 'Macro', icon: mdiMagnifyPlusOutline },
  { value: 'animaliere', label: 'Animalière', icon: mdiPaw },
  { value: 'astro', label: 'Astrophotographie', icon: mdiTelescope },
  { value: 'culinaire', label: 'Culinaire', icon: mdiFoodForkDrink },
  { value: 'nuit', label: 'Photo de nuit', icon: mdiWeatherNight },
  { value: 'sous-marine', label: 'Sous-marine', icon: mdiSwim },
  { value: 'montagne', label: 'Montagne & randonnée', icon: mdiHiking },
  { value: 'urbaine', label: 'Urbaine', icon: mdiCityVariant },
  { value: 'plage', label: 'Plage & mer', icon: mdiBeach },
  { value: 'noir-et-blanc', label: 'Noir et blanc', icon: mdiImageFilterBlackWhite },
  { value: 'drone', label: 'Drone & aérienne', icon: mdiQuadcopter },
  { value: 'evenementiel', label: 'Concerts & événements', icon: mdiMusic },
  { value: 'minimaliste', label: 'Minimaliste', icon: mdiShapeOutline },
  { value: 'mode', label: 'Mode & lifestyle', icon: mdiTshirtCrewOutline },
  { value: 'nature', label: 'Nature & flore', icon: mdiFlowerOutline }
]

const INTERESTS_BY_VALUE = new Map(PHOTOGRAPHY_INTERESTS.map((i) => [i.value, i]))

export function getInterestByValue(value: string): IPhotographyInterest | undefined {
  return INTERESTS_BY_VALUE.get(value)
}
