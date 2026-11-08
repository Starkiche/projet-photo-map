import RouteName from '@/router/RouteName'
import { useAuthStore } from '@/stores/authStore'
import { mdiBookshelf, mdiCamera, mdiChartBox, mdiEarth, mdiSilverwareForkKnife } from '@mdi/js'
import type { LocationQuery, RouteLocationNormalized, RouteLocationNormalizedLoaded, RouteLocationRaw } from 'vue-router'

// Onglets de la page profil (HomePage.vue), à la Instagram : même page et mêmes onglets sur son
// propre profil et sur celui d'un autre. L'onglet ouvert est dans l'URL (`?onglet=`, absent pour la
// Vitrine, onglet par défaut) : lien partageable, bouton retour du navigateur.
export type ProfileTab = 'vitrine' | 'adresses' | 'albums' | 'globe' | 'stats'

export const DEFAULT_PROFILE_TAB: ProfileTab = 'vitrine'

export const PROFILE_TABS: { value: ProfileTab; label: string; icon: string }[] = [
  { value: 'vitrine', label: 'Vitrine', icon: mdiCamera },
  { value: 'adresses', label: 'Adresses', icon: mdiSilverwareForkKnife },
  { value: 'albums', label: 'Albums', icon: mdiBookshelf },
  { value: 'globe', label: 'Globe', icon: mdiEarth },
  { value: 'stats', label: 'Statistiques', icon: mdiChartBox }
]

const TAB_VALUES = PROFILE_TABS.map((tab) => tab.value)

export const parseProfileTab = (query: LocationQuery): ProfileTab => {
  const value = query.onglet
  return typeof value === 'string' && TAB_VALUES.includes(value as ProfileTab) ? (value as ProfileTab) : DEFAULT_PROFILE_TAB
}

export const profileTabRoute = (username: string, tab: ProfileTab): RouteLocationRaw => ({
  name: RouteName.USER_PROFILE,
  params: { username },
  query: tab === DEFAULT_PROFILE_TAB ? {} : { onglet: tab }
})

// Globe affiché dans l'onglet du profil : même contexte « lecture seule » que la page globe
// (/u/:username/globe) pour le détail d'une photo (PhotoInfo.vue, usePhotoActions.ts).
export const isGlobeRoute = (route: RouteLocationNormalizedLoaded): boolean =>
  route.name === RouteName.ALL_PICTURES || (route.name === RouteName.USER_PROFILE && route.query.onglet === 'globe')

// Pages d'un profil (bibliothèque, adresses, globe, statistiques) : chez quelqu'un d'autre, on y
// accède par les onglets de son profil — l'ancienne adresse (liens partagés, notifications…) mène
// à l'onglet correspondant (`meta.otherProfileTab` de la route, garde globale de router/index.ts :
// un `beforeEnter` ne se déclencherait pas en passant de /u/A/albums à /u/B/albums). Sur son propre
// profil, ces pages restent celles de la gestion (menu).
export const redirectOtherProfileToTab = (to: RouteLocationNormalized): RouteLocationRaw | undefined => {
  const tab = to.meta.otherProfileTab
  const username = to.params.username as string | undefined
  if (!tab || !username || username === useAuthStore().currentUsername) return undefined
  return profileTabRoute(username, tab)
}
