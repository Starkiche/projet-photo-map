import AppLayoutDefault from '@/layouts/app-layout-default/AppLayoutDefault.vue'
import RouteName from '@/router/RouteName'
import type { RouteRecordRaw } from 'vue-router'

export const legalRoutes: RouteRecordRaw[] = [
  {
    path: '/contact',
    name: RouteName.CONTACT,
    component: () => import('@/views/legalPage/ContactPage.vue'),
    meta: {
      public: true,
      layout: AppLayoutDefault
    }
  },
  {
    path: '/mentions-legales',
    name: RouteName.MENTIONS_LEGALES,
    component: () => import('@/views/legalPage/MentionsLegalesPage.vue'),
    meta: {
      public: true,
      layout: AppLayoutDefault
    }
  },
  {
    path: '/cgu',
    name: RouteName.CGU,
    component: () => import('@/views/legalPage/CguPage.vue'),
    meta: {
      public: true,
      layout: AppLayoutDefault
    }
  },
  {
    path: '/a-propos',
    name: RouteName.ABOUT,
    component: () => import('@/views/legalPage/AboutPage.vue'),
    meta: {
      public: true,
      layout: AppLayoutDefault
    }
  }
]
