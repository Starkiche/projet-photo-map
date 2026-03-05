import type { RouteRecordRaw } from 'vue-router'
import AppLayoutDefault from '@/layouts/app-layout-default/AppLayoutDefault.vue'
import RouteName from '@/router/RouteName'

export const mainPicturesRoutes: RouteRecordRaw[] = [
  {
    path: '/main-pictures',
    name: RouteName.MAIN_PICTURES,
    component: () => import('@/views/mainPicturesPage/MainPicturesPage.vue'),
    meta: {
      requiresAuth: false,
      layout: AppLayoutDefault
    }
  }
]
