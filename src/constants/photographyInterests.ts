import {
  mdiAccountBoxOutline,
  mdiAirplane,
  mdiBabyFaceOutline,
  mdiBank,
  mdiBarn,
  mdiBeach,
  mdiBike,
  mdiBird,
  mdiBridge,
  mdiCakeVariantOutline,
  mdiCastle,
  mdiChurchOutline,
  mdiCityVariant,
  mdiCityVariantOutline,
  mdiDogSide,
  mdiFerry,
  mdiFirework,
  mdiFlowerOutline,
  mdiFlowerTulipOutline,
  mdiFoodForkDrink,
  mdiGlassWine,
  mdiHiking,
  mdiHorseVariant,
  mdiHumanMaleFemaleChild,
  mdiImageFilterBlackWhite,
  mdiImageFilterHdrOutline,
  mdiIsland,
  mdiLighthouse,
  mdiMagnifyPlusOutline,
  mdiMeditation,
  mdiMotorbike,
  mdiMusic,
  mdiMusicNoteOutline,
  mdiParachuteOutline,
  mdiPaw,
  mdiPineTree,
  mdiQuadcopter,
  mdiRing,
  mdiRunFast,
  mdiSailBoat,
  mdiShapeOutline,
  mdiSki,
  mdiSnowflake,
  mdiStorefrontOutline,
  mdiSwim,
  mdiTelescope,
  mdiTent,
  mdiTerrain,
  mdiTshirtCrewOutline,
  mdiVolcanoOutline,
  mdiWalk,
  mdiWaterfall,
  mdiWaves,
  mdiWeatherNight,
  mdiWeatherSunset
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
  { value: 'nature', label: 'Nature & flore', icon: mdiFlowerOutline },
  { value: 'sport', label: 'Sport', icon: mdiRunFast },
  { value: 'mariage', label: 'Mariage', icon: mdiRing },
  { value: 'famille', label: 'Famille', icon: mdiHumanMaleFemaleChild },
  { value: 'desert', label: 'Désert', icon: mdiTerrain },
  { value: 'neige', label: 'Neige & hiver', icon: mdiSnowflake },
  { value: 'ski', label: 'Ski & snowboard', icon: mdiSki },
  { value: 'foret', label: 'Forêt', icon: mdiPineTree },
  { value: 'lac-riviere', label: 'Lacs & rivières', icon: mdiWaves },
  { value: 'coucher-de-soleil', label: 'Couchers de soleil', icon: mdiWeatherSunset },
  { value: 'monument', label: 'Monuments & châteaux', icon: mdiCastle },
  { value: 'festival', label: 'Festivals', icon: mdiMusicNoteOutline },
  { value: 'marche', label: 'Marchés & artisanat', icon: mdiStorefrontOutline },
  { value: 'oiseaux', label: 'Oiseaux', icon: mdiBird },
  { value: 'jardin', label: 'Jardins & botanique', icon: mdiFlowerTulipOutline },
  { value: 'ile', label: 'Îles', icon: mdiIsland },
  { value: 'croisiere', label: 'Croisière', icon: mdiFerry },
  { value: 'camping', label: 'Camping', icon: mdiTent },
  { value: 'velo', label: 'Vélo', icon: mdiBike },
  { value: 'moto', label: 'Moto & road trip', icon: mdiMotorbike },
  { value: 'voile', label: 'Voile & bateau', icon: mdiSailBoat },
  { value: 'aventure', label: 'Aventure & sports extrêmes', icon: mdiParachuteOutline },
  { value: 'musee', label: 'Musées & culture', icon: mdiBank },
  { value: 'religieux', label: 'Édifices religieux', icon: mdiChurchOutline },
  { value: 'vignoble', label: 'Vignobles & vin', icon: mdiGlassWine },
  { value: 'fete', label: 'Fêtes & anniversaires', icon: mdiCakeVariantOutline },
  { value: 'bebe-enfant', label: 'Bébés & enfants', icon: mdiBabyFaceOutline },
  { value: 'animaux-domestiques', label: 'Animaux domestiques', icon: mdiDogSide },
  { value: 'cascade', label: 'Cascades', icon: mdiWaterfall },
  { value: 'volcan', label: 'Volcans', icon: mdiVolcanoOutline },
  { value: 'pont', label: 'Ponts', icon: mdiBridge },
  { value: 'phare', label: 'Phares', icon: mdiLighthouse },
  { value: 'feu-artifice', label: "Feux d'artifice", icon: mdiFirework },
  { value: 'bien-etre', label: 'Bien-être & yoga', icon: mdiMeditation },
  { value: 'ferme', label: 'Vie rurale & fermes', icon: mdiBarn },
  { value: 'equitation', label: 'Équitation', icon: mdiHorseVariant }
]

const INTERESTS_BY_VALUE = new Map(PHOTOGRAPHY_INTERESTS.map((i) => [i.value, i]))

export function getInterestByValue(value: string): IPhotographyInterest | undefined {
  return INTERESTS_BY_VALUE.get(value)
}

// Catégories des thèmes (sélecteur de thèmes, InterestPicker.vue) : chaque thème appartient à une
// seule catégorie.
export interface IInterestCategory {
  key: string
  label: string
  values: string[]
}

export const INTEREST_CATEGORIES: IInterestCategory[] = [
  { key: 'voyage', label: 'Voyage', values: ['voyage', 'croisiere', 'camping', 'moto'] },
  {
    key: 'nature',
    label: 'Nature & paysages',
    values: ['paysage', 'montagne', 'plage', 'nature', 'desert', 'neige', 'foret', 'lac-riviere', 'coucher-de-soleil', 'jardin', 'ile', 'cascade', 'volcan']
  },
  {
    key: 'ville',
    label: 'Villes & patrimoine',
    values: ['architecture', 'rue', 'urbaine', 'monument', 'religieux', 'pont', 'phare', 'musee', 'marche']
  },
  { key: 'sport', label: 'Sports & activités', values: ['sport', 'ski', 'velo', 'voile', 'aventure', 'equitation', 'bien-etre'] },
  {
    key: 'personnes',
    label: 'Personnes & événements',
    values: ['portrait', 'famille', 'bebe-enfant', 'mariage', 'fete', 'mode', 'evenementiel', 'festival', 'feu-artifice']
  },
  { key: 'animaux', label: 'Animaux', values: ['animaliere', 'oiseaux', 'animaux-domestiques', 'ferme'] },
  { key: 'saveurs', label: 'Saveurs', values: ['culinaire', 'vignoble'] },
  { key: 'styles', label: 'Styles & techniques', values: ['macro', 'nuit', 'noir-et-blanc', 'minimaliste', 'sous-marine', 'drone', 'astro'] }
]
