import type { RouteRecordRaw } from 'vue-router'
import AppLayoutDefault from '@/layouts/app-layout-default/AppLayoutDefault.vue'
import RouteName from '@/router/RouteName'

export const mainPicturesRoutes: RouteRecordRaw[] = [
  {
    path: '/u/:username/photos',
    name: RouteName.MAIN_PICTURES,
    component: () => import('@/views/mainPicturesPage/MainPicturesPage.vue'),
    props: true,
    meta: {
      requiresAuth: false,
      layout: AppLayoutDefault
    }
  }
]
