export enum POINT_FORT {
  TERRASSE = 'Terrasse',
  POINT_DE_VUE = 'Point de vue',
  ROOFTOP = 'Rooftop',
  DECORATION = 'Décoration',
  PISCINE = 'Piscine',
  CULTURE = 'Culture'
}

export type IPointsForts =
  | POINT_FORT.TERRASSE
  | POINT_FORT.POINT_DE_VUE
  | POINT_FORT.ROOFTOP
  | POINT_FORT.DECORATION
  | POINT_FORT.PISCINE
  | POINT_FORT.CULTURE
