import AppLayoutDefault from '@/layouts/app-layout-default/AppLayoutDefault.vue'
import RouteName from '@/router/RouteName'
import type { RouteRecordRaw } from 'vue-router'

export const addAlbumRoutes: RouteRecordRaw[] = [
  {
    path: '/u/:username/albums/nouveau',
    name: RouteName.ADD_ALBUM,
    component: () => import('@/views/addAlbumPage/AddAlbumPage.vue'),
    props: true,
    meta: {
      layout: AppLayoutDefault,
      requiresAuth: true
    }
  }
]
