import AppLayoutDefault from '@/layouts/app-layout-default/AppLayoutDefault.vue'
import RouteName from '@/router/RouteName'
import type { RouteRecordRaw } from 'vue-router'

export const adminRoutes: RouteRecordRaw[] = [
  {
    path: '/admin',
    name: RouteName.ADMIN,
    component: () => import('@/views/adminPage/AdminDashboardPage.vue'),
    meta: {
      requiresAdmin: true,
      layout: AppLayoutDefault
    }
  },
  {
    path: '/admin/finances',
    name: RouteName.ADMIN_FINANCES,
    component: () => import('@/views/adminFinancesPage/AdminFinancesPage.vue'),
    meta: {
      requiresAdmin: true,
      layout: AppLayoutDefault
    }
  }
]
