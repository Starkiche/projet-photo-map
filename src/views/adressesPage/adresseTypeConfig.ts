import {
  mdiBankOutline,
  mdiBed,
  mdiBeach,
  mdiBreadSlice,
  mdiCamera,
  mdiCoffee,
  mdiDanceBallroom,
  mdiFoodCroissant,
  mdiGlassMugVariant,
  mdiHamburger,
  mdiMusic,
  mdiSpa,
  mdiTree,
  mdiIceCream,
  mdiPizza,
  mdiShopping,
  mdiSilverwareForkKnife,
  mdiStar
} from '@mdi/js'
import { ADRESSE_TYPE, type IAdresseType } from './interfaces/IAdresseType'

export interface IAdresseTypeConfig {
  icon: string
  vuetifyColor: string
  hexColor: string
}

export const ADRESSE_TYPE_CONFIG: Record<ADRESSE_TYPE, IAdresseTypeConfig> = {
  [ADRESSE_TYPE.RESTAURANT]: { icon: mdiSilverwareForkKnife, vuetifyColor: 'red', hexColor: '#E53935' },
  [ADRESSE_TYPE.FAST_FOOD]: { icon: mdiHamburger, vuetifyColor: 'amber', hexColor: '#FFA000' },
  [ADRESSE_TYPE.BAR]: { icon: mdiGlassMugVariant, vuetifyColor: 'blue', hexColor: '#1E88E5' },
  [ADRESSE_TYPE.CAFE]: { icon: mdiCoffee, vuetifyColor: 'brown', hexColor: '#6D4C41' },
  [ADRESSE_TYPE.MUSEE]: { icon: mdiBankOutline, vuetifyColor: 'purple', hexColor: '#8E24AA' },
  [ADRESSE_TYPE.BAR_DANSANT]: { icon: mdiDanceBallroom, vuetifyColor: 'pink', hexColor: '#E91E63' },
  [ADRESSE_TYPE.A_VISITER]: { icon: mdiCamera, vuetifyColor: 'green-darken-3', hexColor: '#2E7D32' },
  [ADRESSE_TYPE.PATISSERIE]: { icon: mdiFoodCroissant, vuetifyColor: 'pink', hexColor: '#F06292' },
  [ADRESSE_TYPE.MAGASIN]: { icon: mdiShopping, vuetifyColor: 'teal', hexColor: '#00897B' },
  [ADRESSE_TYPE.HOTEL]: { icon: mdiBed, vuetifyColor: 'indigo', hexColor: '#3949AB' },
  [ADRESSE_TYPE.PLAGE]: { icon: mdiBeach, vuetifyColor: 'yellow', hexColor: '#F9A825' },
  [ADRESSE_TYPE.BOULANGERIE]: { icon: mdiBreadSlice, vuetifyColor: 'brown', hexColor: '#6D4C41' },
  [ADRESSE_TYPE.GLACIER]: { icon: mdiIceCream, vuetifyColor: 'cyan', hexColor: '#00BCD4' },
  [ADRESSE_TYPE.PIZZERIA]: { icon: mdiPizza, vuetifyColor: 'orange', hexColor: '#FF7043' },
  [ADRESSE_TYPE.SPA]:  { icon: mdiSpa,   vuetifyColor: 'light-blue', hexColor: '#29B6F6' },
  [ADRESSE_TYPE.CLUB]: { icon: mdiMusic, vuetifyColor: 'deep-purple', hexColor: '#7B1FA2' },
  [ADRESSE_TYPE.PARC]: { icon: mdiTree,  vuetifyColor: 'green',       hexColor: '#43A047' },
  [ADRESSE_TYPE.VILLE]: { icon: mdiStar, vuetifyColor: 'black', hexColor: '#000000' },
}

const DEFAULT_CONFIG: IAdresseTypeConfig = { icon: mdiStar, vuetifyColor: 'grey', hexColor: '#757575' }

export const getAdresseTypeConfig = (type?: IAdresseType): IAdresseTypeConfig => {
  if (!type) {
    return DEFAULT_CONFIG
  }
  return ADRESSE_TYPE_CONFIG[type] ?? DEFAULT_CONFIG
}
