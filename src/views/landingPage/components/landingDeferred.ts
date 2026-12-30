import type { InjectionKey, Ref } from 'vue'

// Passe à vrai pour afficher d'un coup tous les blocs différés (cf. LandingDeferred.vue), avant
// d'aller à un endroit précis de la page : les positions mesurées sont alors les vraies.
export const landingShowAllKey: InjectionKey<Ref<boolean>> = Symbol('landingShowAll')
