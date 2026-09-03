import AppLayoutDefault from '@/layouts/app-layout-default/AppLayoutDefault.vue'
import RouteName from '@/router/RouteName'
import type { RouteRecordRaw } from 'vue-router'

export const registerRoutes: RouteRecordRaw[] = [
  {
    path: '/inscription',
    name: RouteName.REGISTER,
    component: () => import('@/views/registerPage/RegisterPage.vue'),
    meta: {
      public: true,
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
    // Public par nécessité (pas dans la liste explicite demandée, mais indispensable) : un
    // nouveau compte n'a pas encore de session au moment de cliquer le lien reçu par e-mail —
    // sans ça, personne ne pourrait jamais confirmer son compte.
    path: '/confirmation-email',
    name: RouteName.CONFIRM_EMAIL,
    component: () => import('@/views/registerPage/ConfirmEmailPage.vue'),
    meta: {
      public: true,
      layout: AppLayoutDefault
    }
  }
]
