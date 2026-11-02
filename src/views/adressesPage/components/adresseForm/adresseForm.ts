import { mdiBinoculars, mdiCityVariantOutline, mdiDramaMasks, mdiPool, mdiSofaOutline, mdiTableChair } from '@mdi/js'
import type { IAdresseType } from '../../interfaces/IAdresseType'
import { POINT_FORT, type IPointsForts } from '../../interfaces/IPointsForts'

// Champs communs aux fenêtres « Ajouter une adresse » et « Modifier l'adresse » (les photos sont à part :
// la modification garde aussi les photos déjà en ligne).
export interface IAdresseFormFields {
  title: string
  locationName: string
  country: string
  city: string
  latitude: string
  longitude: string
  description: string
  typeOfAdress: IAdresseType[]
  pointsForts: IPointsForts[]
  noteConsomables: number | undefined
  noteLieu: number | undefined
  webSiteLink: string
  googleMapsLink: string
}

export interface IAdresseFormErrors {
  title: string
  locationName: string
  country: string
  city: string
  latitude: string
  longitude: string
}

export interface IPaysOption {
  label: string
  value: string
  code: string
}

export const emptyAdresseFormErrors = (): IAdresseFormErrors => ({
  title: '',
  locationName: '',
  country: '',
  city: '',
  latitude: '',
  longitude: ''
})

// Remplit `errors` (effacées champ par champ à la saisie) et dit si le formulaire peut partir.
export const validateAdresseForm = (form: IAdresseFormFields, errors: IAdresseFormErrors): boolean => {
  const checks: [keyof IAdresseFormErrors, boolean, string][] = [
    ['title', !!form.title.trim(), 'Le titre est requis'],
    ['locationName', !!form.locationName.trim(), "L'adresse est requise"],
    ['country', !!form.country, 'Le pays est requis'],
    ['city', !!form.city.trim(), 'La ville est requise'],
    ['latitude', !!form.latitude.trim(), 'La latitude est requise'],
    ['longitude', !!form.longitude.trim(), 'La longitude est requise']
  ]
  let valid = true
  for (const [field, ok, message] of checks) {
    if (!ok) {
      errors[field] = message
      valid = false
    }
  }
  return valid
}

export const POINT_FORT_ICONS: Record<IPointsForts, string> = {
  [POINT_FORT.TERRASSE]: mdiTableChair,
  [POINT_FORT.POINT_DE_VUE]: mdiBinoculars,
  [POINT_FORT.ROOFTOP]: mdiCityVariantOutline,
  [POINT_FORT.DECORATION]: mdiSofaOutline,
  [POINT_FORT.PISCINE]: mdiPool,
  [POINT_FORT.CULTURE]: mdiDramaMasks
}
