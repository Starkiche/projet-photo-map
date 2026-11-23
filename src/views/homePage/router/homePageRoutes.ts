import AppLayoutDefault from '@/layouts/app-layout-default/AppLayoutDefault.vue'
import RouteName from '@/router/RouteName'
import type { RouteRecordRaw } from 'vue-router'

export const homePageRoutes: RouteRecordRaw[] = [
  {
    path: '/u/:username',
    name: RouteName.USER_PROFILE,
    component: () => import('@/views/homePage/HomePage.vue'),
    props: true,
    meta: {
      layout: AppLayoutDefault,
      showProfileSidebar: true
    }
  },
  {
    path: '/u/:username/stats',
    name: RouteName.PROFILE_STATS,
    component: () => import('@/views/homePage/components/HomeStats.vue'),
    props: true,
    meta: {
      layout: AppLayoutDefault,
      // Chez quelqu'un d'autre : bandeau de retour à son profil (ProfileContextBar.vue).
      profileSection: 'stats',
      showProfileSidebar: true
    }
  }
]
