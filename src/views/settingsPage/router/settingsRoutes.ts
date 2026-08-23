import AppLayoutDefault from '@/layouts/app-layout-default/AppLayoutDefault.vue'
import RouteName from '@/router/RouteName'
import type { RouteRecordRaw } from 'vue-router'

export const settingsRoutes: RouteRecordRaw[] = [
  {
    path: '/parametres',
    name: RouteName.SETTINGS,
    component: () => import('@/views/settingsPage/SettingsPage.vue'),
    meta: {
      requiresAuth: true,
      layout: AppLayoutDefault
    }
  }
]
