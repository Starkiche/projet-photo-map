import AppLayoutDefault from '@/layouts/app-layout-default/AppLayoutDefault.vue'
import RouteName from '@/router/RouteName'
import type { RouteRecordRaw } from 'vue-router'

// Centre d'aide : cartes par catégorie (/aide) et page d'un sujet (/aide/:slug). Réservé aux
// utilisateurs connectés (pas de meta.public).
export const helpRoutes: RouteRecordRaw[] = [
  {
    path: '/aide',
    name: RouteName.HELP,
    component: () => import('@/views/helpPage/HelpPage.vue'),
    meta: { layout: AppLayoutDefault }
  },
  {
    path: '/aide/:slug',
    name: RouteName.HELP_TOPIC,
    component: () => import('@/views/helpPage/HelpTopicPage.vue'),
    props: true,
    meta: { layout: AppLayoutDefault }
  }
]
