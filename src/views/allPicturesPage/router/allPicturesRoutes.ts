import type { RouteRecordRaw } from 'vue-router'
import AppLayoutDefault from '@/layouts/app-layout-default/AppLayoutDefault.vue'
import RouteName from '@/router/RouteName'

export const allPicturesRoutes: RouteRecordRaw[] = [
  {
    path: '/u/:username/globe',
    name: RouteName.ALL_PICTURES,
    component: () => import('@/views/allPicturesPage/AllPicturesView.vue'),
    props: true,
    meta: {
      layout: AppLayoutDefault,
      showProfileSidebar: true
    }
  }
]
