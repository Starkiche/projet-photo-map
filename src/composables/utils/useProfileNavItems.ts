import RouteName from '@/router/RouteName'
import { useAuthStore } from '@/stores/authStore'
import { useProfileSidebarUsername } from './useProfileSidebarUsername'
import { mdiAccountCircleOutline, mdiBookshelf, mdiChartBox, mdiEarth, mdiImageMultipleOutline, mdiSilverwareForkKnife } from '@mdi/js'
import { computed, type ComputedRef } from 'vue'
import { useRoute } from 'vue-router'
import { useDisplay } from 'vuetify'

// Hauteur de AppProfileMobileTabs.vue — utilisée aussi par AppLayoutDefault.vue pour réserver la
// place correspondante (margin-top / max-height de #main) tant que cette barre est affichée.
export const PROFILE_MOBILE_TABS_HEIGHT = 48

// Vrai tant qu'AppProfileMobileTabs.vue (barre fixe au-dessus du bottom nav, mobile uniquement) est
// affichée : uniquement en train de consulter le profil (ou l'une de ses pages : albums, adresses,
// globe) de QUELQU'UN D'AUTRE. Sur son propre profil, la navigation passe par les panneaux des boutons
// "Photos", "Adresses" et "Profil" du bottom nav (AppNavMobile.vue) — pas de barre secondaire. Explorer n'a plus non
// plus de barre équivalente (AppExploreMobileTabs.vue, retiré) : son sous-menu est aussi devenu un
// dropdown sur le bottom nav.
export const useShowProfileMobileTabsBar = () => {
  const { mobile } = useDisplay()
  const route = useRoute()
  const authStore = useAuthStore()
  const username = useProfileSidebarUsername()
  const isOtherProfile = computed(
    () => !!route.meta.showProfileSidebar && !!username.value && username.value !== authStore.currentUsername
  )
  return computed(() => mobile.value && isOtherProfile.value)
}

// Hauteur de la barre d'onglets du profil (AppProfileMobileTabs.vue) quand elle est affichée, 0
// sinon : pour les éléments fixes qui doivent la dégager (hauteur du globe, attribution des cartes,
// barres propres à une page…). Les boutons ronds flottants, eux, passent par `--fab-bottom`
// (AppLayoutDefault.vue), qui en tient déjà compte.
export const useMobileProfileTabsOffset = () => {
  const hasBar = useShowProfileMobileTabsBar()
  return computed(() => (hasBar.value ? PROFILE_MOBILE_TABS_HEIGHT : 0))
}

export interface ProfileNavItem {
  value: string
  label: string
  icon: string
  to: { name: string; params: { username: string } }
}

// Partagé entre AppProfileSidebar.vue (colonne desktop) et AppProfileMobileTabs.vue (barre
// horizontale mobile) — mêmes destinations, mêmes libellés/icônes, pour ne pas les faire
// diverger accidentellement d'un composant à l'autre. « Photos » (toutes mes photos, MyPhotosPage.vue)
// seulement sur son propre profil : la page ne montre jamais les photos de quelqu'un d'autre.
// Liste vide tant que `username` n'est pas connu (ex: /album/:folder, dont la route n'a pas de
// paramètre `:username` — le propriétaire n'est résolu qu'une fois l'album chargé, cf.
// useProfileSidebarUsername.ts) : générer des `:to` avec un username vide fait planter la
// résolution de route de vue-router ("Missing required param") dès le montage de la sidebar, avant
// même que l'utilisateur clique dessus.
export const useProfileNavItems = (username: ComputedRef<string>) => {
  const authStore = useAuthStore()
  return computed<ProfileNavItem[]>(() => {
    if (!username.value) return []
    const isOwn = username.value === authStore.currentUsername
    return [
      { value: 'profil', label: 'PROFIL', icon: mdiAccountCircleOutline, to: { name: RouteName.USER_PROFILE, params: { username: username.value } } },
      { value: 'albums', label: 'BIBLIOTHÈQUE', icon: mdiBookshelf, to: { name: RouteName.VOYAGES, params: { username: username.value } } },
      ...(isOwn
        ? [{ value: 'photos', label: 'PHOTOS', icon: mdiImageMultipleOutline, to: { name: RouteName.MY_PHOTOS, params: { username: username.value } } }]
        : []),
      { value: 'adresses', label: 'ADRESSES', icon: mdiSilverwareForkKnife, to: { name: RouteName.ADRESSES, params: { username: username.value } } },
      { value: 'globe', label: 'GLOBE', icon: mdiEarth, to: { name: RouteName.ALL_PICTURES, params: { username: username.value } } },
      { value: 'stats', label: 'STATISTIQUES', icon: mdiChartBox, to: { name: RouteName.PROFILE_STATS, params: { username: username.value } } }
    ]
  })
}
