import AppLayoutDefault from '@/layouts/app-layout-default/AppLayoutDefault.vue'
import RouteName from '@/router/RouteName'
import type { RouteRecordRaw } from 'vue-router'

// Administration : vue d'ensemble, gestion (comptes, inscriptions, défi, aide), ressources & limites
// (plans gratuits des services), finances, charte graphique (inventaire des styles).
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
    path: '/admin/gestion',
    name: RouteName.ADMIN_MANAGE,
    component: () => import('@/views/adminPage/AdminManagePage.vue'),
    meta: {
      requiresAdmin: true,
      layout: AppLayoutDefault
    }
  },
  {
    path: '/admin/ressources',
    name: RouteName.ADMIN_RESOURCES,
    component: () => import('@/views/adminPage/AdminResourcesPage.vue'),
    meta: {
      requiresAdmin: true,
      layout: AppLayoutDefault
    }
  },
  {
    path: '/admin/charte',
    name: RouteName.ADMIN_DESIGN,
    component: () => import('@/views/adminPage/designSystem/AdminDesignSystemPage.vue'),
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
