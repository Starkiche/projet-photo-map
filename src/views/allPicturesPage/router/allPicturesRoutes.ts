import type { RouteRecordRaw } from 'vue-router'
import AppLayoutDefault from '@/layouts/app-layout-default/AppLayoutDefault.vue'
import RouteName from '@/router/RouteName'

export const allPicturesRoutes: RouteRecordRaw[] = [
  {
    path: '/u/:username/globe',
    name: RouteName.ALL_PICTURES,
    component: () => import('@/views/allPicturesPage/AllPicturesView.vue'),
    props: true,
    meta: {
      layout: AppLayoutDefault,
      // Chez quelqu'un d'autre : bandeau de retour à son profil (ProfileContextBar.vue).
      profileSection: 'globe',
      showProfileSidebar: true,
      // Globe sur toute la place disponible (PC) : pas de pied de page.
      hideFooter: true,
      // Sur mobile, la navigation tactile sur le globe (pan/zoom Cesium) déclenchait aussi le
      // scroll de la page elle-même (#main), le globe n'occupant pas exactement toute la hauteur
      // visible — cf. AppLayoutDefault.vue, qui bloque le scroll de page sur cette route précise.
      mobileNoScroll: true
    }
  }
]
