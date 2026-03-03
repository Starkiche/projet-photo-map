import AppLayoutDefault from '@/layouts/app-layout-default/AppLayoutDefault.vue'
import VoyagesListSideFilter from '@/views/voyagesPage/components/VoyagesListSideFilter.vue'
import type { RouteRecordRaw } from 'vue-router'
import RouteName from './routeName'

export const voyagesListRoutes: RouteRecordRaw[] = [
  {
    path: '/voyages',
    name: RouteName.VOYAGES,
    component: () => import('@/views/voyagesPage/VoyagesListPage.vue'),
    meta: {
      layout: AppLayoutDefault,
      sidebar: {
        component: VoyagesListSideFilter,
        title: 'Filtres'
      }
    }
  }
]
