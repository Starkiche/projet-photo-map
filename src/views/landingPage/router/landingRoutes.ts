import AppLayoutDefault from '@/layouts/app-layout-default/AppLayoutDefault.vue'
import RouteName from '@/router/RouteName'
import type { RouteRecordRaw } from 'vue-router'

export const landingRoutes: RouteRecordRaw[] = [
  {
    path: '/bienvenue',
    name: RouteName.LANDING,
    component: () => import('@/views/landingPage/LandingPage.vue'),
    meta: {
      public: true,
      layout: AppLayoutDefault
    }
  }
]
