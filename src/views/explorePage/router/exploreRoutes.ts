import AppLayoutDefault from '@/layouts/app-layout-default/AppLayoutDefault.vue'
import RouteName from '@/router/RouteName'
import type { RouteRecordRaw } from 'vue-router'

export const exploreRoutes: RouteRecordRaw[] = [
  {
    path: '/explorer',
    name: RouteName.EXPLORE,
    component: () => import('@/views/explorePage/ExplorePage.vue'),
    meta: {
      requiresAuth: false,
      layout: AppLayoutDefault
    }
  }
]
