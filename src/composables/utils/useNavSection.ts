import RouteName from '@/router/RouteName'
import { ADMIN_ROUTE_NAMES } from '@/router/adminRouteNames'
import { useAuthStore } from '@/stores/authStore'
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { useProfileSidebarUsername } from './useProfileSidebarUsername'

// Rubrique du menu principal (PC : barre du haut + sidebar de ses sous-menus ; mêmes rubriques que
// le bottom nav mobile, plus « Planifier un voyage » à part) d'après la page affichée.
// `other` : une page du profil de quelqu'un d'autre (sa propre sidebar, AppProfileSidebar.vue).
export type INavSection = 'photos' | 'adresses' | 'explorer' | 'profil' | 'plans' | 'other'

const PHOTOS_ROUTES: string[] = [RouteName.VOYAGES, RouteName.MY_PHOTOS, RouteName.ALL_PICTURES, RouteName.VOYAGE_CONSULT]
const OWN_PROFILE_ROUTES: string[] = [RouteName.USER_PROFILE, RouteName.PROFILE_STATS]
const PROFILE_MENU_ROUTES: string[] = [RouteName.SETTINGS, RouteName.HELP, RouteName.HELP_TOPIC]
const PLANS_ROUTES: string[] = [RouteName.TRIP_PLANS, RouteName.TRIP_PLAN_DETAIL, RouteName.TRIP_PLAN_PREVIEW]

export const useNavSection = () => {
  const route = useRoute()
  const authStore = useAuthStore()
  const username = useProfileSidebarUsername()

  return computed<INavSection | null>(() => {
    const name = route.name as string
    const isOwn = !username.value || username.value === authStore.currentUsername
    if (PHOTOS_ROUTES.includes(name)) return isOwn ? 'photos' : 'other'
    if (name === RouteName.ADRESSES) return isOwn ? 'adresses' : 'other'
    if (OWN_PROFILE_ROUTES.includes(name)) return isOwn ? 'profil' : 'other'
    if (PROFILE_MENU_ROUTES.includes(name)) return 'profil'
    // Administration : sous-menu du profil (admins seulement, cf. AppProfileSidebar.vue).
    if (ADMIN_ROUTE_NAMES.includes(name)) return 'profil'
    if (name === RouteName.EXPLORE) return 'explorer'
    // Le défi fait partie d'Explorer (sous-menu « Défi du jour »).
    if (name === RouteName.CHALLENGES || name === RouteName.CHALLENGE_GAME) return 'explorer'
    if (PLANS_ROUTES.includes(name)) return 'plans'
    return null
  })
}
