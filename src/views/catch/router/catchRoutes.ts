import AppLayoutEmpty from '@/layouts/AppLayoutEmpty.vue'
import type { RouteRecordRaw } from 'vue-router'
import RouteName from './routeName'

export const catchRoutes: RouteRecordRaw[] = [
  {
    path: '/acces-interdit',
    name: RouteName.ACCESS_DENIED,
    component: () => import('@/views/catch/views/NotAuthorizedView.vue'),
    meta: {
      layout: AppLayoutEmpty
    }
  },
  {
    // Non public (demande explicite : seules bienvenue/mentions légales/contact/à propos/
    // inscription le sont) : une URL invalide pour un visiteur déconnecté renvoie vers la page
    // de bienvenue plutôt que de révéler une page 404.
    path: '/:pathMatch(.*)*',
    name: RouteName.PAGE_NOT_FOUND,
    component: () => import('@/views/catch/views/NotFoundView.vue'),
    meta: {
      layout: AppLayoutEmpty
    }
  }
]
