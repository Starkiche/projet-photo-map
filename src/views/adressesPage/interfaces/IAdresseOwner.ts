import type { UserSummary } from '@/services/usersService'

// Membre listé dans le panneau « Adresses de la communauté » (GET /api/addresses/owners) : même carte
// que l'annuaire Explorer (ExploreUserCard.vue), plus ses adresses.
export interface IAdresseOwner extends UserSummary {
  // Adresses de ce membre visibles par le visiteur.
  count: number
  // Compte suivi par le visiteur : listé en premier.
  isFollowed: boolean
  // Villes (ou pays, à défaut de ville) les plus représentées, 3 au plus.
  topPlaces: string[]
}
