import AppLayoutDefault from '@/layouts/app-layout-default/AppLayoutDefault.vue'
import type { RouteRecordRaw } from 'vue-router'
import RouteName from './routeName'

export const voyagePageRoutes: RouteRecordRaw[] = [
  {
    path: '/voyage/:folder',
    name: RouteName.VOYAGE_CONSULT,
    component: () => import('@/views/voyagePage/VoyageConsultPage.vue'),
    meta: {
      layout: AppLayoutDefault
    }
  }
]
