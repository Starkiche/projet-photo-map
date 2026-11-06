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
    // Recherche de « Toutes mes photos » (bouton loupe) : personnes et tags. Toujours vierge : une
    // adresse avec des paramètres (?tag=…) est ramenée à /photos/recherche.
    path: '/u/:username/photos/recherche',
    name: RouteName.MY_PHOTOS_SEARCH,
    component: () => import('@/views/myPhotosPage/MyPhotosSearchPage.vue'),
    beforeEnter: [
      onlyOwnProfile(RouteName.MY_PHOTOS_SEARCH),
      (to) =>
        Object.keys(to.query).length ? { name: RouteName.MY_PHOTOS_SEARCH, params: to.params, replace: true } : true
    ],
    meta: {
      layout: AppLayoutDefault,
      showProfileSidebar: true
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
  },
  {
    // Page « Personnes » : personnes reconnues sur ses photos (privé), visages à confirmer / identifier.
    path: '/u/:username/personnes',
    name: RouteName.MY_PEOPLE,
    component: () => import('@/views/myPhotosPage/MyPeoplePage.vue'),
    beforeEnter: onlyOwnProfile(RouteName.MY_PEOPLE),
    meta: {
      layout: AppLayoutDefault,
      showProfileSidebar: true
    }
  }
]
