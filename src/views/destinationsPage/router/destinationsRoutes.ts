import type { RouteRecordRaw } from 'vue-router'
import AppLayoutDefault from '@/layouts/app-layout-default/AppLayoutDefault.vue'
import RouteName from '@/router/RouteName'

export const destinationsRoutes: RouteRecordRaw[] = [
  {
    path: '/destinations',
    name: RouteName.DESTINATIONS,
    component: () => import('@/views/destinationsPage/DestinationsPage.vue'),
    meta: {
      requiresAuth: false,
      layout: AppLayoutDefault
    }
  }
]
