import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'
import AppLayoutDefault from '@/layouts/app-layout-default/AppLayoutDefault.vue'

const routes: RouteRecordRaw[] = [
  {
    path: '/',
    name: 'home',
    component: () => {
      return import('@/views/homePage/HomePage.vue')
    },
    meta: {
      layout: AppLayoutDefault,
      itemSubMenu: {
        label: 'test'
      }
    }
  }
]

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: routes
})

export default router
