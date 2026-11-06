import type { NavigationGuardWithThis, RouteRecordRaw } from 'vue-router'
import AppLayoutDefault from '@/layouts/app-layout-default/AppLayoutDefault.vue'
import RouteName from '@/router/RouteName'
import { useAuthStore } from '@/stores/authStore'

// L'adresse d'un autre profil renvoie vers la sienne (pages réservées à ses propres photos).
const onlyOwnProfile =
  (name: string): NavigationGuardWithThis<undefined> =>
  (to) => {
    const currentUsername = useAuthStore().currentUsername
    if (currentUsername && to.params.username !== currentUsername) {
      return { name, params: { username: currentUsername }, query: to.query }
    }
    return true
  }

export const myPhotosRoutes: RouteRecordRaw[] = [
  {
    // Page « Toutes mes photos » : uniquement les siennes. Sous /u/:username comme les autres pages
    // du profil (sidebar, menu Profil). `?tag=plage` / `?untagged=1` : filtre par tag.
    path: '/u/:username/photos',
    name: RouteName.MY_PHOTOS,
    component: () => import('@/views/myPhotosPage/MyPhotosPage.vue'),
    beforeEnter: onlyOwnProfile(RouteName.MY_PHOTOS),
    meta: {
      layout: AppLayoutDefault,
      showProfileSidebar: true,
      // Grille aussi haute que toute la photothèque : pas de pied de page tout en bas.
      hideFooter: true
    }
  },
  {
    // Page « Mes tags » : tous ses tags, à renommer, fusionner ou supprimer sur toutes ses photos.
    path: '/u/:username/tags',
    name: RouteName.MY_TAGS,
    component: () => import('@/views/myPhotosPage/MyTagsPage.vue'),
    beforeEnter: onlyOwnProfile(RouteName.MY_TAGS),
    meta: {
      layout: AppLayoutDefault,
      showProfileSidebar: true
    }
  }
]
