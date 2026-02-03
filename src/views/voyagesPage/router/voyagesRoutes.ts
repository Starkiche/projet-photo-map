import AppLayoutDefault from '@/layouts/app-layout-default/AppLayoutDefault.vue'
import type { RouteRecordRaw } from 'vue-router'
import RouteName from './routeName'
import VoyagesListFilter from '../components/VoyagesListFilter.vue'

export const voyagesRoutes: RouteRecordRaw[] = [
  {
    path: '/voyages',
    name: RouteName.VOYAGES,
    component: () => import('@/views/voyagesPage/VoyagesPage.vue'),
    meta: {
      layout: AppLayoutDefault,
      sidebar: {
        title: 'Filtrer les voyages',
        component: VoyagesListFilter
      }
    }
  }
]
