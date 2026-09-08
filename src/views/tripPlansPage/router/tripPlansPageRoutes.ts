import AppLayoutDefault from '@/layouts/app-layout-default/AppLayoutDefault.vue'
import RouteName from '@/router/RouteName'
import type { RouteRecordRaw } from 'vue-router'

export const tripPlansPageRoutes: RouteRecordRaw[] = [
  {
    path: '/plans',
    name: RouteName.TRIP_PLANS,
    component: () => import('@/views/tripPlansPage/TripPlansListPage.vue'),
    meta: {
      layout: AppLayoutDefault
    }
  },
  {
    path: '/plans/:id',
    name: RouteName.TRIP_PLAN_DETAIL,
    component: () => import('@/views/tripPlansPage/TripPlanDetailPage.vue'),
    props: true,
    meta: {
      layout: AppLayoutDefault
    }
  }
]
