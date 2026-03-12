import AppLayoutEmpty from '@/layouts/AppLayoutEmpty.vue'
import type { RouteRecordRaw } from 'vue-router'
import RouteName from './routeName'

export const catchRoutes: RouteRecordRaw[] = [
  {
    path: '/acces-interdit',
    name: RouteName.ACCESS_DENIED,
    component: () => import('@/views/catch/views/NotAuthorizedView.vue'),
    meta: {
      requiresAuth: true,
      layout: AppLayoutEmpty
    }
  },
  {
    path: '/:pathMatch(.*)*',
    name: RouteName.PAGE_NOT_FOUND,
    component: () => import('@/views/catch/views/NotFoundView.vue'),
    meta: {
      requiresAuth: false,
      layout: AppLayoutEmpty
    }
  }
]
