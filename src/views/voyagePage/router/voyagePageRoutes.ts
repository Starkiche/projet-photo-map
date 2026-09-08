import AppLayoutDefault from '@/layouts/app-layout-default/AppLayoutDefault.vue'
import RouteName from '@/router/RouteName'
import type { RouteRecordRaw } from 'vue-router'

export const voyagePageRoutes: RouteRecordRaw[] = [
  {
    path: '/album/:folder',
    name: RouteName.VOYAGE_CONSULT,
    component: () => import('@/views/voyagePage/VoyageConsultPage.vue'),
    meta: {
      layout: AppLayoutDefault,
      // Pas de paramètre `:username` dans cette route (l'album n'est identifié que par son
      // dossier) — AppProfileSidebar.vue/AppProfileMobileTabs.vue résolvent le propriétaire via
      // useProfileSidebarUsername(), rempli par VoyageConsultPage.vue une fois l'album chargé.
      showProfileSidebar: true
    }
  }
]
