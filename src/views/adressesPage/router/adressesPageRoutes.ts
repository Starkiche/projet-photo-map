import AppLayoutDefault from '@/layouts/app-layout-default/AppLayoutDefault.vue'
import AdressesSideFilter from '@/views/adressesPage/components/AdressesSideFilter.vue'
import type { RouteRecordRaw } from 'vue-router'
import RouteName from './routeName'

export const adressesPageRoutes: RouteRecordRaw[] = [
  {
    path: '/adresses',
    name: RouteName.ADRESSES,
    component: () => import('@/views/adressesPage/AdressesPage.vue'),
    meta: {
      layout: AppLayoutDefault,
      sidebar: {
        component: AdressesSideFilter,
        title: 'Filtres'
      }
    }
  }
]
