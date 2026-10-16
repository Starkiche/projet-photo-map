import AppLayoutDefault from '@/layouts/app-layout-default/AppLayoutDefault.vue'
import RouteName from '@/router/RouteName'
import type { RouteRecordRaw } from 'vue-router'

// Défi quotidien : calendrier du mois (/defi) et partie d'un jour (/defi/AAAA-MM-JJ).
export const challengeRoutes: RouteRecordRaw[] = [
  {
    path: '/defi',
    name: RouteName.CHALLENGES,
    component: () => import('@/views/challengePage/ChallengesPage.vue'),
    meta: {
      layout: AppLayoutDefault
    }
  },
  {
    path: '/defi/:date',
    name: RouteName.CHALLENGE_GAME,
    component: () => import('@/views/challengePage/ChallengeGamePage.vue'),
    props: true,
    meta: {
      layout: AppLayoutDefault
    }
  }
]
