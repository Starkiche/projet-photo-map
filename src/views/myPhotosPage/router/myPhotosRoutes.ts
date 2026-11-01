import type { RouteRecordRaw } from 'vue-router'
import AppLayoutDefault from '@/layouts/app-layout-default/AppLayoutDefault.vue'
import RouteName from '@/router/RouteName'
import { useAuthStore } from '@/stores/authStore'

export const myPhotosRoutes: RouteRecordRaw[] = [
  {
    // Page « Toutes mes photos » : uniquement les siennes. Sous /u/:username comme les autres pages
    // du profil (sidebar, menu Profil) ; l'adresse d'un autre profil renvoie vers la sienne.
    path: '/u/:username/photos',
    name: RouteName.MY_PHOTOS,
    component: () => import('@/views/myPhotosPage/MyPhotosPage.vue'),
    beforeEnter: (to) => {
      const currentUsername = useAuthStore().currentUsername
      if (currentUsername && to.params.username !== currentUsername) {
        return { name: RouteName.MY_PHOTOS, params: { username: currentUsername } }
      }
      return true
    },
    meta: {
      layout: AppLayoutDefault,
      showProfileSidebar: true,
      // Grille aussi haute que toute la photothèque : pas de pied de page tout en bas.
      hideFooter: true
    }
  }
]
