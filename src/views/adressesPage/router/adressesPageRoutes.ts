import AppLayoutDefault from '@/layouts/app-layout-default/AppLayoutDefault.vue'
import RouteName from '@/router/RouteName'
import AdressesSideFilter from '@/views/adressesPage/components/AdressesSideFilter.vue'
import type { RouteRecordRaw } from 'vue-router'

export const adressesPageRoutes: RouteRecordRaw[] = [
  {
    path: '/u/:username/adresses',
    name: RouteName.ADRESSES,
    component: () => import('@/views/adressesPage/AdressesPage.vue'),
    props: true,
    meta: {
      layout: AppLayoutDefault,
      showProfileSidebar: true,
      sidebar: {
        component: AdressesSideFilter,
        title: 'Filtres'
      }
    }
  }
]
