import RouteName from '@/router/RouteName'
import { mdiAccountCircleOutline, mdiBagSuitcaseOutline, mdiChartBox, mdiEarth, mdiSilverwareForkKnife } from '@mdi/js'
import { computed, type ComputedRef } from 'vue'
import { useRoute } from 'vue-router'
import { useDisplay } from 'vuetify'

// Hauteur de AppProfileMobileTabs.vue — utilisée aussi par AppLayoutDefault.vue pour réserver la
// place correspondante (margin-top / max-height de #main) tant que cette barre est affichée.
export const PROFILE_MOBILE_TABS_HEIGHT = 48

// Tous les boutons flottants (ScrollToTopButton, HelpButton, FAB "Ajouter une adresse/un album"...)
// positionnés en `bottom: ...px` doivent remonter de cette hauteur sur les pages profil consultées
// sur mobile, pour ne pas se retrouver sous/derrière AppProfileMobileTabs.vue (barre fixe juste
// au-dessus du bottom nav, cf. AppLayoutDefault.vue). Composable plutôt que dupliquer ce calcul
// (route + breakpoint) dans chacun de ces composants.
export const useMobileProfileTabsOffset = () => {
  const { mobile } = useDisplay()
  const route = useRoute()
  return computed(() => (mobile.value && route.meta.showProfileSidebar ? PROFILE_MOBILE_TABS_HEIGHT : 0))
}

export interface ProfileNavItem {
  value: string
  label: string
  icon: string
  to: { name: string; params: { username: string } }
}

// Partagé entre AppProfileSidebar.vue (colonne desktop) et AppProfileMobileTabs.vue (barre
// horizontale mobile) — mêmes 5 destinations, mêmes libellés/icônes, pour ne pas les faire
// diverger accidentellement d'un composant à l'autre.
export const useProfileNavItems = (username: ComputedRef<string>) =>
  computed<ProfileNavItem[]>(() => [
    { value: 'profil', label: 'PROFIL', icon: mdiAccountCircleOutline, to: { name: RouteName.USER_PROFILE, params: { username: username.value } } },
    { value: 'albums', label: 'ALBUMS', icon: mdiBagSuitcaseOutline, to: { name: RouteName.VOYAGES, params: { username: username.value } } },
    { value: 'adresses', label: 'ADRESSES', icon: mdiSilverwareForkKnife, to: { name: RouteName.ADRESSES, params: { username: username.value } } },
    { value: 'globe', label: 'GLOBE', icon: mdiEarth, to: { name: RouteName.ALL_PICTURES, params: { username: username.value } } },
    { value: 'stats', label: 'STATISTIQUES', icon: mdiChartBox, to: { name: RouteName.PROFILE_STATS, params: { username: username.value } } }
  ])
