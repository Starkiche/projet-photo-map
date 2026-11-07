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
      showProfileSidebar: true,
      sidebar: {
        component: VoyagesListSideFilter,
        title: 'Filtres',
        sheet: true
      }
    }
  }
]
