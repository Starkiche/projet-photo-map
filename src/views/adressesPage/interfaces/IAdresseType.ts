export enum ADRESSE_TYPE {
  RESTAURANT = 'Restaurant',
  BAR = 'Bar',
  CAFE = 'Café',
  MUSEE = 'Musée',
  BAR_DANSANT = 'Bar dansant',
  A_VISITER = 'A visiter',
  PATISSERIE = 'Patisserie'
}

export type IAdresseType =
  | ADRESSE_TYPE.RESTAURANT
  | ADRESSE_TYPE.BAR
  | ADRESSE_TYPE.CAFE
  | ADRESSE_TYPE.MUSEE
  | ADRESSE_TYPE.BAR_DANSANT
  | ADRESSE_TYPE.A_VISITER
  | ADRESSE_TYPE.PATISSERIE
