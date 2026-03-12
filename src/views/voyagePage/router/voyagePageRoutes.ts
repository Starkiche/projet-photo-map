import AppLayoutDefault from '@/layouts/app-layout-default/AppLayoutDefault.vue'
import RouteName from '@/router/RouteName'
import type { RouteRecordRaw } from 'vue-router'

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
