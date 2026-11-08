import AppLayoutDefault from '@/layouts/app-layout-default/AppLayoutDefault.vue'
import RouteName from '@/router/RouteName'
import AdressesSideFilter from '@/views/adressesPage/components/AdressesSideFilter.vue'
import type { RouteRecordRaw } from 'vue-router'

export const adressesPageRoutes: RouteRecordRaw[] = [
  {
    path: '/u/:username/adresses',
    name: RouteName.ADRESSES,
    component: () => import('@/views/adressesPage/AdressesPage.vue'),
    props: true,
    meta: {
      layout: AppLayoutDefault,
      // Profil de quelqu'un d'autre : onglet Adresses de son profil (cf. profileTabs.ts).
      otherProfileTab: 'adresses',
      showProfileSidebar: true,
      // Carte pleine page : pas de pied de page (PC), il la tronquait en bas.
      hideFooter: true,
      sidebar: {
        component: AdressesSideFilter,
        title: 'Filtres'
      }
    }
  }
]
