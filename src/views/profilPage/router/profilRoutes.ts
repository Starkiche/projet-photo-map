import AppLayoutDefault from '@/layouts/app-layout-default/AppLayoutDefault.vue'
import RouteName from '@/router/RouteName'
import type { RouteRecordRaw } from 'vue-router'

export const profilRoutes: RouteRecordRaw[] = [
  {
    path: '/profil',
    name: RouteName.PROFIL,
    component: () => import('@/views/profilPage/ProfilPage.vue'),
    meta: {
      requiresAuth: true,
      layout: AppLayoutDefault
    }
  }
]
