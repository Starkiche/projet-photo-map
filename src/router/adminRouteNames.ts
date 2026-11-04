import RouteName from '@/router/RouteName'

// Pages admin (cf. views/adminPage/router/adminRoutes.ts) : rubrique « Profil » du menu, lien
// « Administration » de la sidebar profil et du panneau profil mobile, affiché aux seuls admins.
// La sécurité ne repose pas sur ce lien : pages protégées par meta.requiresAdmin (router/index.ts)
// et toutes les API admin par requireAdmin côté serveur (rôle relu en base à chaque requête).
export const ADMIN_ROUTE_NAMES: string[] = [
  RouteName.ADMIN,
  RouteName.ADMIN_MANAGE,
  RouteName.ADMIN_RESOURCES,
  RouteName.ADMIN_FINANCES,
  RouteName.ADMIN_DESIGN
]
