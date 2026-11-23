import RouteName from '@/router/RouteName'
import { mdiBookshelf, mdiChartBox, mdiEarth, mdiSilverwareForkKnife } from '@mdi/js'
import type { RouteLocationNormalized, RouteLocationNormalizedLoaded, RouteLocationRaw } from 'vue-router'

// Rubriques d'un profil, chacune sur sa propre page : albums, globe, adresses, statistiques.
// La page profil (HomePage.vue) ne montre que la vitrine et les meilleures adresses. Chez quelqu'un
// d'autre, des tuiles mènent à ces pages (HomeProfileShortcuts.vue), où un bandeau collé en haut
// rappelle chez qui l'on est et ramène à son profil (ProfileContextBar.vue, `meta.profileSection`
// de la route). Chez soi, on y va par le menu.
export type ProfileSection = 'albums' | 'globe' | 'adresses' | 'stats'

export const PROFILE_SECTIONS: { value: ProfileSection; label: string; icon: string; routeName: string }[] = [
  { value: 'albums', label: 'Albums', icon: mdiBookshelf, routeName: RouteName.VOYAGES },
  { value: 'globe', label: 'Globe', icon: mdiEarth, routeName: RouteName.ALL_PICTURES },
  { value: 'adresses', label: 'Adresses', icon: mdiSilverwareForkKnife, routeName: RouteName.ADRESSES },
  { value: 'stats', label: 'Statistiques', icon: mdiChartBox, routeName: RouteName.PROFILE_STATS }
]

export const profileSectionRoute = (username: string, section: ProfileSection): RouteLocationRaw => ({
  name: PROFILE_SECTIONS.find((s) => s.value === section)!.routeName,
  params: { username }
})

// Titre du bandeau : « Albums de Léa », « Statistiques de Léa »…
export const profileSectionTitle = (section: ProfileSection, name: string): string =>
  `${PROFILE_SECTIONS.find((s) => s.value === section)!.label} de ${name}`

// Globe d'un profil : contexte « lecture seule » pour le détail d'une photo (PhotoInfo.vue,
// usePhotoActions.ts).
export const isGlobeRoute = (route: RouteLocationNormalizedLoaded): boolean => route.name === RouteName.ALL_PICTURES

// Anciens liens vers un onglet du profil (`/u/B?onglet=albums`, partagés quand le profil avait des
// onglets) : la page de la rubrique. `?onglet=vitrine` (ou inconnu) : le profil, sans le paramètre.
export const redirectLegacyProfileTab = (to: RouteLocationNormalized): RouteLocationRaw | undefined => {
  if (to.name !== RouteName.USER_PROFILE || to.query.onglet === undefined) return undefined
  const username = to.params.username as string
  const section = PROFILE_SECTIONS.find((s) => s.value === to.query.onglet)
  if (section) return profileSectionRoute(username, section.value)
  const { onglet: _onglet, ...query } = to.query
  return { name: RouteName.USER_PROFILE, params: { username }, query, hash: to.hash }
}
