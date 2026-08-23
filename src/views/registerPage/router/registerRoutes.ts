import AppLayoutDefault from '@/layouts/app-layout-default/AppLayoutDefault.vue'
import RouteName from '@/router/RouteName'
import type { RouteRecordRaw } from 'vue-router'

export const registerRoutes: RouteRecordRaw[] = [
  {
    path: '/inscription',
    name: RouteName.REGISTER,
    component: () => import('@/views/registerPage/RegisterPage.vue'),
    meta: {
      layout: AppLayoutDefault
    }
  },
  {
    // Ancien format des liens d'invitation (fonctionnalité retirée) : redirige proprement vers
    // la nouvelle page d'inscription plutôt que de laisser un lien partagé auparavant tomber en 404.
    path: '/inviter/:code',
    redirect: { name: RouteName.REGISTER }
  },
  {
    path: '/confirmation-email',
    name: RouteName.CONFIRM_EMAIL,
    component: () => import('@/views/registerPage/ConfirmEmailPage.vue'),
    meta: {
      layout: AppLayoutDefault
    }
  }
]
