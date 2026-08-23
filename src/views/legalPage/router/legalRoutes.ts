import AppLayoutDefault from '@/layouts/app-layout-default/AppLayoutDefault.vue'
import RouteName from '@/router/RouteName'
import type { RouteRecordRaw } from 'vue-router'

export const legalRoutes: RouteRecordRaw[] = [
  {
    path: '/contact',
    name: RouteName.CONTACT,
    component: () => import('@/views/legalPage/ContactPage.vue'),
    meta: {
      layout: AppLayoutDefault
    }
  },
  {
    path: '/mentions-legales',
    name: RouteName.MENTIONS_LEGALES,
    component: () => import('@/views/legalPage/MentionsLegalesPage.vue'),
    meta: {
      layout: AppLayoutDefault
    }
  }
]
