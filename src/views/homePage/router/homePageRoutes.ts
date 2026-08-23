import AppLayoutDefault from '@/layouts/app-layout-default/AppLayoutDefault.vue'
import RouteName from '@/router/RouteName'
import type { RouteRecordRaw } from 'vue-router'

export const homePageRoutes: RouteRecordRaw[] = [
  {
    path: '/u/:username',
    name: RouteName.USER_PROFILE,
    component: () => import('@/views/homePage/HomePage.vue'),
    props: true,
    meta: {
      layout: AppLayoutDefault
    }
  }
]
