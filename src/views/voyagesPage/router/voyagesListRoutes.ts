import AppLayoutDefault from '@/layouts/app-layout-default/AppLayoutDefault.vue'
import RouteName from '@/router/RouteName'
import { defineAsyncComponent } from 'vue'
import type { RouteRecordRaw } from 'vue-router'

// Chargé avec la page, pas à l'ouverture de l'app (les routes sont toutes lues au démarrage).
const VoyagesListSideFilter = defineAsyncComponent(() => import('@/views/voyagesPage/components/VoyagesListSideFilter.vue'))

export const voyagesListRoutes: RouteRecordRaw[] = [
  {
    path: '/u/:username/albums',
    name: RouteName.VOYAGES,
    component: () => import('@/views/voyagesPage/VoyagesListPage.vue'),
    props: true,
    meta: {
      layout: AppLayoutDefault,
      // Chez quelqu'un d'autre : bandeau de retour à son profil (ProfileContextBar.vue).
      profileSection: 'albums',
      showProfileSidebar: true,
      sidebar: {
        component: VoyagesListSideFilter,
        title: 'Filtres',
        sheet: true
      }
    }
  }
]
