import AppLayoutDefault from '@/layouts/app-layout-default/AppLayoutDefault.vue'
import RouteName from '@/router/RouteName'
import type { RouteRecordRaw } from 'vue-router'

export const forgotPasswordRoutes: RouteRecordRaw[] = [
  {
    path: '/mot-de-passe-oublie',
    name: RouteName.FORGOT_PASSWORD,
    component: () => import('@/views/forgotPasswordPage/ForgotPasswordPage.vue'),
    meta: {
      public: true,
      layout: AppLayoutDefault
    }
  },
  {
    // Public par nécessité : on clique ce lien reçu par email avant d'avoir une session.
    path: '/reinitialiser-mot-de-passe',
    name: RouteName.RESET_PASSWORD,
    component: () => import('@/views/forgotPasswordPage/ResetPasswordPage.vue'),
    meta: {
      public: true,
      layout: AppLayoutDefault
    }
  }
]
