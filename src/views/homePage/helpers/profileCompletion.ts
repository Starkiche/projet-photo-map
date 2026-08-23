import type { PublicProfile } from '@/services/usersService'

// Partagé entre HomeProfileCompletion.vue (affichage de la checklist) et HomePage.vue (le divider
// juste au-dessus ne doit apparaître que tant que cette checklist est elle-même affichée) — une
// seule définition de "profil complet" pour éviter que les deux se désynchronisent.
export const isProfileComplete = (profile: PublicProfile): boolean =>
  !!profile.displayName &&
  !!profile.avatarUrl &&
  !!profile.coverUrl &&
  !!profile.bio &&
  profile.interests.length > 0 &&
  profile.voyageCount > 0 &&
  profile.addressCount > 0
