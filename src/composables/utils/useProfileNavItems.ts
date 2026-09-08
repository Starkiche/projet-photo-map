import RouteName from '@/router/RouteName'
import { mdiAccountCircleOutline, mdiBagSuitcaseOutline, mdiChartBox, mdiEarth, mdiSilverwareForkKnife } from '@mdi/js'
import { computed, type ComputedRef } from 'vue'
import { useRoute } from 'vue-router'
import { useDisplay } from 'vuetify'

// Hauteur de AppProfileMobileTabs.vue — utilisée aussi par AppLayoutDefault.vue pour réserver la
// place correspondante (margin-top / max-height de #main) tant que cette barre est affichée.
export const PROFILE_MOBILE_TABS_HEIGHT = 48

// Vrai tant qu'une barre secondaire (AppProfileMobileTabs.vue sur les pages profil, ou
// AppExploreMobileTabs.vue sur Explorer) est affichée au-dessus du bottom nav, mobile uniquement —
// Explorer n'a pas de meta.showProfileSidebar (ce n'est pas une page profil) mais affiche sa propre
// barre au même emplacement depuis l'ajout d'AppExploreMobileTabs.vue.
const useHasMobileSecondTabsBar = () => {
  const { mobile } = useDisplay()
  const route = useRoute()
  return computed(() => mobile.value && (!!route.meta.showProfileSidebar || route.name === RouteName.EXPLORE))
}

// Tous les boutons flottants (ScrollToTopButton, HelpButton, FAB "Ajouter une adresse/un album"...)
// positionnés en `bottom: ...px` doivent remonter de cette hauteur quand une barre secondaire est
// affichée sur mobile, pour ne pas se retrouver sous/derrière elle (cf. AppLayoutDefault.vue).
// Composable plutôt que dupliquer ce calcul (route + breakpoint) dans chacun de ces composants.
export const useMobileProfileTabsOffset = () => {
  const hasBar = useHasMobileSecondTabsBar()
  return computed(() => (hasBar.value ? PROFILE_MOBILE_TABS_HEIGHT : 0))
}

// Variante réservée à HelpButton.vue/ScrollToTopButton.vue : ces deux boutons ont, hors pages
// profil/Explorer, un écart d'environ 30px au-dessus du bottom nav déjà intégré à leurs valeurs
// `bottom`. Reprendre useMobileProfileTabsOffset() tel quel empilerait ce même écart de 30px
// au-dessus de la barre secondaire, ce qui les éloigne trop d'elle ("quasiment collés" demandé par
// l'utilisateur). -22 ramène cet écart à ~8px pour ces deux boutons uniquement, sans toucher à
// PROFILE_MOBILE_TABS_HEIGHT (qui doit rester exact ailleurs, ex: dimensionnement de #main).
export const useMobileProfileTabsButtonOffset = () => {
  const hasBar = useHasMobileSecondTabsBar()
  return computed(() => (hasBar.value ? PROFILE_MOBILE_TABS_HEIGHT - 22 : 0))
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
// Liste vide tant que `username` n'est pas connu (ex: /album/:folder, dont la route n'a pas de
// paramètre `:username` — le propriétaire n'est résolu qu'une fois l'album chargé, cf.
// useProfileSidebarUsername.ts) : générer des `:to` avec un username vide fait planter la
// résolution de route de vue-router ("Missing required param") dès le montage de la sidebar, avant
// même que l'utilisateur clique dessus.
export const useProfileNavItems = (username: ComputedRef<string>) =>
  computed<ProfileNavItem[]>(() => {
    if (!username.value) return []
    return [
      { value: 'profil', label: 'PROFIL', icon: mdiAccountCircleOutline, to: { name: RouteName.USER_PROFILE, params: { username: username.value } } },
      { value: 'albums', label: 'ALBUMS', icon: mdiBagSuitcaseOutline, to: { name: RouteName.VOYAGES, params: { username: username.value } } },
      { value: 'adresses', label: 'ADRESSES', icon: mdiSilverwareForkKnife, to: { name: RouteName.ADRESSES, params: { username: username.value } } },
      { value: 'globe', label: 'GLOBE', icon: mdiEarth, to: { name: RouteName.ALL_PICTURES, params: { username: username.value } } },
      { value: 'stats', label: 'STATISTIQUES', icon: mdiChartBox, to: { name: RouteName.PROFILE_STATS, params: { username: username.value } } }
    ]
  })
