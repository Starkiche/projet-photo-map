import AppLayoutDefault from '@/layouts/app-layout-default/AppLayoutDefault.vue'
import RouteName from '@/router/RouteName'
import type { RouteRecordRaw } from 'vue-router'

// Page d'envoi de photos ouverte sur le téléphone via le QR code : publique (le lien signé fait
// office d'autorisation). Sans session sur le téléphone, la mise en page n'affiche aucune barre de
// navigation.
export const phoneUploadRoutes: RouteRecordRaw[] = [
  {
    path: '/envoi/:token',
    name: RouteName.PHONE_UPLOAD,
    component: () => import('@/views/phoneUploadPage/PhoneUploadPage.vue'),
    props: true,
    meta: {
      public: true,
      layout: AppLayoutDefault
    }
  }
]
