import type { RouteRecordRaw } from 'vue-router'
import RouteName from './routeName'
import AppLayoutDefault from '@/layouts/app-layout-default/AppLayoutDefault.vue'

export const allPicturesRoutes: RouteRecordRaw[] = [
  {
    path: '/all-pictures',
    name: RouteName.ALL_PICTURES,
    component: () => import('@/views/allPicturesPage/AllPicturesView.vue'),
    meta: {
      requiresAuth: false,
      layout: AppLayoutDefault
    }
  }
]
