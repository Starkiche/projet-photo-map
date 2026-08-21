// Sous-ensemble de champs partagé entre la création (page dédiée) et l'édition (modal) d'un
// album, porté par le composant partagé VoyageFormFields.vue.
export interface IVoyageFormValues {
  title: string
  resume: string
  countries: string[]
  locations: string[]
  startDate: string
  endDate: string
  tags: string[]
  visibility?: 'public' | 'private' | 'followers'
}
