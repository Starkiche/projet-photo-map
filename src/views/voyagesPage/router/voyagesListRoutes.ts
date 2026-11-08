import AppLayoutDefault from '@/layouts/app-layout-default/AppLayoutDefault.vue'
import RouteName from '@/router/RouteName'
import VoyagesListSideFilter from '@/views/voyagesPage/components/VoyagesListSideFilter.vue'
import type { RouteRecordRaw } from 'vue-router'

export const voyagesListRoutes: RouteRecordRaw[] = [
  {
    path: '/u/:username/albums',
    name: RouteName.VOYAGES,
    component: () => import('@/views/voyagesPage/VoyagesListPage.vue'),
    props: true,
    meta: {
      layout: AppLayoutDefault,
      // Profil de quelqu'un d'autre : onglet Albums de son profil (cf. profileTabs.ts).
      otherProfileTab: 'albums',
      showProfileSidebar: true,
      sidebar: {
        component: VoyagesListSideFilter,
        title: 'Filtres',
        sheet: true
      }
    }
  }
]
