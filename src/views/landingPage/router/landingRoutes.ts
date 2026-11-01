import AppLayoutDefault from '@/layouts/app-layout-default/AppLayoutDefault.vue'
import RouteName from '@/router/RouteName'
import type { RouteRecordRaw } from 'vue-router'

export const landingRoutes: RouteRecordRaw[] = [
  {
    path: '/bienvenue',
    name: RouteName.LANDING,
    component: () => import('@/views/landingPage/LandingPage.vue'),
    meta: {
      public: true,
      layout: AppLayoutDefault
    }
  },
  {
    // Page « En savoir plus » d'une fonctionnalité (contenu dans landingFeatures.ts).
    path: '/bienvenue/:slug',
    name: RouteName.LANDING_FEATURE,
    component: () => import('@/views/landingPage/LandingFeaturePage.vue'),
    props: true,
    meta: {
      public: true,
      layout: AppLayoutDefault
    }
  }
]
