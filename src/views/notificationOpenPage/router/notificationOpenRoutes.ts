import AppLayoutDefault from '@/layouts/app-layout-default/AppLayoutDefault.vue'
import RouteName from '@/router/RouteName'
import type { RouteRecordRaw } from 'vue-router'

// Ouverte par le toucher d'une notification sur le téléphone (public/sw.js).
export const notificationOpenRoutes: RouteRecordRaw[] = [
  {
    path: '/notification/:id',
    name: RouteName.NOTIFICATION_OPEN,
    component: () => import('@/views/notificationOpenPage/NotificationOpenPage.vue'),
    meta: {
      layout: AppLayoutDefault
    }
  }
]
