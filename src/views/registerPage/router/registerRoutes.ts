import AppLayoutDefault from '@/layouts/app-layout-default/AppLayoutDefault.vue'
import RouteName from '@/router/RouteName'
import type { RouteRecordRaw } from 'vue-router'

export const registerRoutes: RouteRecordRaw[] = [
  {
    path: '/inviter/:code',
    name: RouteName.REGISTER,
    component: () => import('@/views/registerPage/RegisterPage.vue'),
    props: true,
    meta: {
      layout: AppLayoutDefault
    }
  }
]
