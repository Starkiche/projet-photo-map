import AppLayoutDefault from '@/layouts/app-layout-default/AppLayoutDefault.vue'
import RouteName from '@/router/RouteName'
import { defineAsyncComponent } from 'vue'
import type { RouteRecordRaw } from 'vue-router'

// Chargé avec la page, pas à l'ouverture de l'app (les routes sont toutes lues au démarrage).
const AdressesSideFilter = defineAsyncComponent(() => import('@/views/adressesPage/components/AdressesSideFilter.vue'))

export const adressesPageRoutes: RouteRecordRaw[] = [
  {
    path: '/u/:username/adresses',
    name: RouteName.ADRESSES,
    component: () => import('@/views/adressesPage/AdressesPage.vue'),
    props: true,
    meta: {
      layout: AppLayoutDefault,
      // Chez quelqu'un d'autre : bandeau de retour à son profil (ProfileContextBar.vue).
      profileSection: 'adresses',
      showProfileSidebar: true,
      // Carte pleine page : pas de pied de page (PC), il la tronquait en bas.
      hideFooter: true,
      // La carte occupe tout l'écran : pas de scroll de page en dessous (PC comme mobile).
      noScroll: true,
      sidebar: {
        component: AdressesSideFilter,
        title: 'Filtres'
      }
    }
  }
]
