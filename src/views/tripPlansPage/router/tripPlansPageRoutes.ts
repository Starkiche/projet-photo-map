import AppLayoutDefault from '@/layouts/app-layout-default/AppLayoutDefault.vue'
import RouteName from '@/router/RouteName'
import { tripPlansService } from '@/services/tripPlansService'
import type { NavigationGuard, RouteLocationNormalized, RouteRecordRaw } from 'vue-router'

// Les pages d'un voyage ont pour adresse un identifiant aléatoire (/plans/<slug>) plutôt que son
// numéro. Avant d'ouvrir la page : slug → numéro (passé en `id`) ; un ancien lien /plans/<numéro>
// est redirigé vers /plans/<slug>. Inaccessible : numéro 0 (« Plan introuvable »).
const resolvedIds = new Map<string, number>()
const resolvePlanKey: NavigationGuard = async (to) => {
  const key = String(to.params.id ?? '')
  const resolved = await tripPlansService.resolve(key)
  if (resolved?.slug && resolved.slug !== key) return { name: to.name, params: { ...to.params, id: resolved.slug }, query: to.query, hash: to.hash, replace: true }
  resolvedIds.set(key, resolved?.id ?? 0)
  return true
}
const resolvedProps = (route: RouteLocationNormalized) => ({ id: String(resolvedIds.get(String(route.params.id)) ?? 0) })

export const tripPlansPageRoutes: RouteRecordRaw[] = [
  {
    path: '/plans',
    name: RouteName.TRIP_PLANS,
    component: () => import('@/views/tripPlansPage/TripPlansListPage.vue'),
    meta: {
      layout: AppLayoutDefault
    }
  },
  {
    path: '/plans/:id',
    name: RouteName.TRIP_PLAN_DETAIL,
    component: () => import('@/views/tripPlansPage/TripPlanDetailPage.vue'),
    beforeEnter: resolvePlanKey,
    props: resolvedProps,
    meta: {
      layout: AppLayoutDefault
    }
  },
  {
    // Aperçu en lecture seule, à exporter en PDF.
    path: '/plans/:id/apercu',
    name: RouteName.TRIP_PLAN_PREVIEW,
    component: () => import('@/views/tripPlansPage/TripPlanPreviewPage.vue'),
    beforeEnter: resolvePlanKey,
    props: resolvedProps,
    meta: {
      layout: AppLayoutDefault
    }
  },
  {
    // Aperçu public (lien secret à jeton aléatoire, sans compte).
    path: '/apercu/:token',
    name: RouteName.TRIP_PLAN_PUBLIC,
    component: () => import('@/views/tripPlansPage/TripPlanPreviewPage.vue'),
    props: true,
    meta: {
      public: true,
      layout: AppLayoutDefault
    }
  }
]
