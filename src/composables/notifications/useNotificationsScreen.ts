import { computed } from 'vue'
import { useRoute, useRouter, type LocationQuery, type RouteLocationNormalized } from 'vue-router'

// Écran des notifications sur mobile : ouvert par-dessus la page en cours, signalé dans l'URL
// (?notifications=1) plutôt qu'une page à part. La page dessous reste telle quelle (pas de
// rechargement, défilement conservé) et le retour du téléphone ferme l'écran.
export const NOTIFICATIONS_QUERY_KEY = 'notifications'

const withoutFlag = (query: LocationQuery): LocationQuery => {
  const rest = { ...query }
  delete rest[NOTIFICATIONS_QUERY_KEY]
  return rest
}

// Seule l'ouverture / la fermeture de l'écran change (même page, mêmes autres paramètres) :
// router/index.ts ne touche alors ni au défilement ni à l'écran de chargement.
export function isNotificationsScreenToggle(to: RouteLocationNormalized, from: RouteLocationNormalized): boolean {
  if (to.path !== from.path) return false
  if ((to.query[NOTIFICATIONS_QUERY_KEY] === '1') === (from.query[NOTIFICATIONS_QUERY_KEY] === '1')) return false
  return JSON.stringify(withoutFlag(to.query)) === JSON.stringify(withoutFlag(from.query))
}

export function useNotificationsScreen() {
  const route = useRoute()
  const router = useRouter()

  const isOpen = computed(() => route.query[NOTIFICATIONS_QUERY_KEY] === '1')

  const open = () => {
    if (isOpen.value) return
    void router.push({ query: { ...route.query, [NOTIFICATIONS_QUERY_KEY]: '1' } })
  }

  // Ouvert depuis la page juste derrière dans l'historique : on y revient (comme le retour du
  // téléphone). Sinon (lien direct, page rechargée) : on retire seulement le paramètre.
  const close = () => {
    if (!isOpen.value) return
    const target = router.resolve({ query: withoutFlag(route.query) }).fullPath
    const back = (window.history.state as { back?: string | null } | null)?.back
    if (back === target) router.back()
    else void router.replace(target)
  }

  return { isOpen, open, close }
}
