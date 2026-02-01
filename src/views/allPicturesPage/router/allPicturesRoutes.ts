import AppLayoutLogin from '@/layouts/app-layout-login/AppLayoutLogin.vue'
import type { RouteRecordRaw } from 'vue-router'
import RouteName from './routeName'

export const allPicturesRoutes: RouteRecordRaw[] = [
  {
    path: '/all-pictures',
    name: RouteName.ALL_PICTURES,
    component: () => import('@/views/allPicturesPage/AllPicturesView.vue'),
    meta: {
      requiresAuth: false,
      layout: AppLayoutLogin
    }
  },
]
