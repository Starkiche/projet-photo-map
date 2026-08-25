import AppLayoutDefault from '@/layouts/app-layout-default/AppLayoutDefault.vue'
import RouteName from '@/router/RouteName'
import type { RouteRecordRaw } from 'vue-router'

export const addressListsPageRoutes: RouteRecordRaw[] = [
  {
    path: '/listes-adresses/:id',
    name: RouteName.ADDRESS_LIST_DETAIL,
    component: () => import('@/views/addressListsPage/AddressListDetailPage.vue'),
    props: true,
    meta: {
      requiresAuth: false,
      layout: AppLayoutDefault
    }
  }
]
