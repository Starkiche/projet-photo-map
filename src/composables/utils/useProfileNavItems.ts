import RouteName from '@/router/RouteName'
import { mdiAccountCircleOutline, mdiBookshelf, mdiChartBox, mdiEarth, mdiImageMultipleOutline, mdiSilverwareForkKnife } from '@mdi/js'
import { computed, type ComputedRef } from 'vue'
import type { RouteLocationRaw } from 'vue-router'

export interface ProfileNavItem {
  value: string
  label: string
  icon: string
  to: RouteLocationRaw
}

// Pages de son propre profil (panneaux du bottom nav mobile, AppNavMobile.vue). Le profil de
// quelqu'un d'autre n'a pas de navigation à part : tout passe par les tuiles de son profil
// (HomeProfileShortcuts.vue, cf. profileSections.ts).
// Liste vide tant que `username` n'est pas connu : générer des `:to` avec un username vide fait
// planter la résolution de route de vue-router ("Missing required param").
export const useProfileNavItems = (username: ComputedRef<string>) =>
  computed<ProfileNavItem[]>(() => {
    if (!username.value) return []
    const params = { username: username.value }
    return [
      { value: 'profil', label: 'PROFIL', icon: mdiAccountCircleOutline, to: { name: RouteName.USER_PROFILE, params } },
      { value: 'albums', label: 'BIBLIOTHÈQUE', icon: mdiBookshelf, to: { name: RouteName.VOYAGES, params } },
      { value: 'photos', label: 'PHOTOS', icon: mdiImageMultipleOutline, to: { name: RouteName.MY_PHOTOS, params } },
      { value: 'adresses', label: 'ADRESSES', icon: mdiSilverwareForkKnife, to: { name: RouteName.ADRESSES, params } },
      { value: 'globe', label: 'GLOBE', icon: mdiEarth, to: { name: RouteName.ALL_PICTURES, params } },
      { value: 'stats', label: 'STATISTIQUES', icon: mdiChartBox, to: { name: RouteName.PROFILE_STATS, params } }
    ]
  })
