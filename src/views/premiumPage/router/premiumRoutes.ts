import AppLayoutDefault from '@/layouts/app-layout-default/AppLayoutDefault.vue'
import RouteName from '@/router/RouteName'
import type { RouteRecordRaw } from 'vue-router'

// Offre Premium (présentation, statut du compte). Réservée aux utilisateurs connectés.
export const premiumRoutes: RouteRecordRaw[] = [
  {
    path: '/premium',
    name: RouteName.PREMIUM,
    component: () => import('@/views/premiumPage/PremiumPage.vue'),
    meta: { layout: AppLayoutDefault }
  }
]
