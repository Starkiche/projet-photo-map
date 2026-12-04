import BaseMenuLink from '@/components/ui-kit/containment/base-menu-link/BaseMenuLink.vue'
import BaseMenuLinkItem from '@/components/ui-kit/containment/base-menu-link/components/BaseMenuLinkItem.vue'
import BaseCard from '@/components/ui-kit/containment/BaseCard.vue'
import BaseDialog from '@/components/ui-kit/containment/BaseDialog.vue'
import BaseDivider from '@/components/ui-kit/containment/BaseDivider.vue'
import BaseDropdown from '@/components/ui-kit/containment/BaseDropdown.vue'
import BaseExpansionPanels from '@/components/ui-kit/containment/BaseExpansionPanels.vue'
import BaseInputCalendarRange from '@/components/ui-kit/containment/BaseInputCalendarRange.vue'
import BaseProgressLinear from '@/components/ui-kit/containment/BaseProgressLinear.vue'
import BaseToolTip from '@/components/ui-kit/containment/BaseToolTip.vue'
import BaseInputDate from '@/components/ui-kit/customs/base-input-date/BaseInputDate.vue'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import BaseTable from '@/components/ui-kit/data-display/BaseTable.vue'
import BaseAlert from '@/components/ui-kit/feedback/BaseAlert.vue'
import BaseBadge from '@/components/ui-kit/feedback/BaseBadge.vue'
import BaseBanner from '@/components/ui-kit/feedback/BaseBanner.vue'
import BaseSkeletonLoader from '@/components/ui-kit/feedback/BaseSkeletonLoader.vue'
import BaseSnackbar from '@/components/ui-kit/feedback/BaseSnackbar.vue'
import BaseBtnToggle from '@/components/ui-kit/form/BaseBtnToggle.vue'
import BaseInputAutocomplete from '@/components/ui-kit/form/BaseInputAutocomplete.vue'
import BaseInputCheckboxes from '@/components/ui-kit/form/BaseInputCheckboxes.vue'
import BaseInputFile from '@/components/ui-kit/form/BaseInputFile.vue'
import BaseInputNumber from '@/components/ui-kit/form/BaseInputNumber.vue'
import BaseInputRadio from '@/components/ui-kit/form/BaseInputRadio.vue'
import BaseInputSelect from '@/components/ui-kit/form/BaseInputSelect.vue'
import BaseInputSwitch from '@/components/ui-kit/form/BaseInputSwitch.vue'
import BaseInputTextarea from '@/components/ui-kit/form/BaseInputTextarea.vue'
import BaseInputTextFields from '@/components/ui-kit/form/BaseInputTextFields.vue'
import BaseAvatar from '@/components/ui-kit/images-icons/BaseAvatar.vue'
import { i18n } from '@/plugins/i18n'
import { vuetify } from '@/plugins/vuetify'
import { setVuetifyInstance, useThemeStore } from '@/stores/themeStore'
import { createPinia } from 'pinia'
import { createApp, watch } from 'vue'
import App from './App.vue'
import BaseListLoader from './components/ui-kit/feedback/BaseListLoader.vue'
import router from './router'
import RouteName from './router/RouteName'
import { installModalHistory } from '@/composables/utils/modalHistory'
import { installDirectionalButtonFill } from '@/composables/utils/directionalButtonFill'
import { installStaleChunkReload } from '@/composables/utils/staleChunkReload'
import 'leaflet/dist/leaflet.css'
// Écoute `beforeinstallprompt` dès le chargement (l'événement peut précéder le montage du bandeau
// d'installation, cf. InstallAppBanner.vue).
import '@/composables/utils/useInstallPrompt'

const app = createApp(App)
const pinia = createPinia()

app
  .component('BaseMenuLink', BaseMenuLink)
  .component('BaseMenuLinkItem', BaseMenuLinkItem)
  .component('BaseCard', BaseCard)
  .component('BaseDialog', BaseDialog)
  .component('BaseDivider', BaseDivider)
  .component('BaseDropdown', BaseDropdown)
  .component('BaseExpansionPanels', BaseExpansionPanels)
  .component('BaseInputCalendarRange', BaseInputCalendarRange)
  .component('BaseProgressLinear', BaseProgressLinear)
  .component('BaseToolTip', BaseToolTip)
  .component('BaseTypography', BaseTypography)
  .component('BaseInputDate', BaseInputDate)
  .component('BaseTable', BaseTable)
  .component('BaseAlert', BaseAlert)
  .component('BaseBadge', BaseBadge)
  .component('BaseBanner', BaseBanner)
  .component('BaseSkeletonLoader', BaseSkeletonLoader)
  .component('BaseSnackbar', BaseSnackbar)
  .component('BaseBtnToggle', BaseBtnToggle)
  .component('BaseInputAutocomplete', BaseInputAutocomplete)
  .component('BaseInputCheckboxes', BaseInputCheckboxes)
  .component('BaseInputFile', BaseInputFile)
  .component('BaseInputNumber', BaseInputNumber)
  .component('BaseInputRadio', BaseInputRadio)
  .component('BaseInputSelect', BaseInputSelect)
  .component('BaseInputSwitch', BaseInputSwitch)
  .component('BaseInputTextarea', BaseInputTextarea)
  .component('BaseInputTextFields', BaseInputTextFields)
  .component('BaseAvatar', BaseAvatar)
  .component('BaseListLoader', BaseListLoader)

app.use(pinia).use(router).use(i18n).use(vuetify)

// Bouton « retour » avec une modale ouverte (photo…) : ferme la modale au lieu de quitter la page.
installModalHistory(router)
// Morceau de l'app introuvable (nouvelle version en ligne, réseau coupé) : rechargement automatique
// au lieu d'un écran blanc.
installStaleChunkReload(router)
// Boutons à bordure : remplissage depuis le point d'entrée du curseur (ordinateur).
installDirectionalButtonFill()

// Initialize theme store with vuetify instance BEFORE mounting
setVuetifyInstance(vuetify)
const themeStore = useThemeStore()
themeStore.loadTheme()

// Restore authentication state — volontairement PAS awaited avant le mount : `/api/auth/me`
// peut prendre ~30s sur un cold start Render, et un serveur qui met ce temps à répondre est
// justement le scénario où l'appli doit déjà être montée pour pouvoir l'afficher (loader, message
// "Le serveur démarre...") plutôt que de laisser un écran blanc sans aucun retour tant que cet
// appel n'a pas répondu. La redirection initiale de "/" et les liens du nav retombent sur le
// username décodé du JWT (currentUsername) tant que le vrai profil n'est pas encore arrivé.
const { useAuthStore } = await import('@/stores/authStore')
const authStore = useAuthStore()
authStore.restoreUser()

// Session perdue alors qu'une page réservée aux connectés est déjà affichée (jeton expiré refusé
// par /api/auth/me, déconnexion...) : la garde du routeur (router/index.ts) ne s'exécute qu'au
// prochain changement de page, l'utilisateur restait donc sur une page "fantôme" jusqu'à un
// rafraîchissement. On renvoie tout de suite vers /bienvenue, comme la garde l'aurait fait.
watch(
  () => authStore.isAuthenticated,
  (isAuthenticated) => {
    if (isAuthenticated) return
    const current = router.currentRoute.value
    if (current.name && !current.meta.public) router.replace({ name: RouteName.LANDING })
  }
)

// Notifications sur le téléphone (services/pushService.ts) : service worker, messages qu'il envoie
// à l'app ouverte, et abonnement de cet appareil remis à jour à chaque connexion.
// Secondaire : un échec de chargement ici (réseau qui flanche) ne doit pas empêcher l'app de
// s'afficher — sinon écran blanc.
try {
  const { installPush, pushService } = await import('@/services/pushService')
  const { useNotificationsStore } = await import('@/stores/notificationsStore')
  const notificationsStore = useNotificationsStore()
  installPush({
    onNotificationsChanged: () => void notificationsStore.refreshUnreadCount(),
    onOpenUrl: (path) => void router.push(path)
  })
  // Pas encore activées sur cet appareil : proposées une fois dans une fenêtre (usePushInvite.ts).
  const { usePushInvite } = await import('@/composables/notifications/usePushInvite')
  const pushInvite = usePushInvite()
  watch(
    () => authStore.isAuthenticated,
    (isAuthenticated) => {
      if (!isAuthenticated) return
      void pushService.syncThisDevice()
      pushInvite.offerDialogOnce()
    },
    { immediate: true }
  )
} catch (error) {
  console.error('[push] initialisation impossible', error)
}

// Écran de démarrage du serveur (coldStartStore.ts) : affiché seulement si le serveur ne répond pas
// à l'ouverture de l'app. Les intercepteurs ci-dessous ne font que signaler les réponses de l'API
// (fermeture anticipée de l'écran, rechargement si des requêtes ont échoué pendant l'attente). Les
// uploads (FormData) sont exclus : leur issue ne dit rien de l'état du serveur.
const { useColdStartStore } = await import('@/stores/coldStartStore')
const coldStartStore = useColdStartStore()
// Seules les requêtes vers NOTRE API comptent (pas les tuiles de carte, ni les services tiers) :
// c'est son réveil qu'on veut signaler, et une requête tierce lente ou bloquée ne doit pas
// afficher (ni bloquer) cet écran.
const API_BASE = import.meta.env.VITE_API_URL || '/api'
// Envoi depuis le téléphone (/api/upload-links/…, page /envoi) : pas compté. Le serveur y travaille
// longtemps (photos lourdes) : une requête lente ne veut pas dire qu'il démarre, et la page a sa
// propre attente.
const isApiRequest = (input: RequestInfo | URL) => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
  return (url.startsWith(API_BASE) || url.includes('/api/')) && !url.includes('/upload-links/')
}
const _originalFetch = window.fetch.bind(window)
// Le store interroge lui-même le serveur pendant l'attente, avec le fetch d'origine (non compté).
coldStartStore.configure(_originalFetch, API_BASE)
// Serveur endormi dès l'ouverture : écran de démarrage directement, sans passer par le chargement.
coldStartStore.probeAtStartup()

// Session coupée côté serveur (jeton expiré, mot de passe changé ailleurs, compte supprimé) : le
// serveur répond 401 « Invalid token ». On déconnecte — le watch ci-dessus renvoie vers /bienvenue —
// mais seulement si la requête portait le jeton ACTUEL : une vieille requête partie avant une
// reconnexion ne doit pas couper la nouvelle session.
const endSessionIfRejected = (status: number | undefined, errorCode: unknown, authorization: unknown) => {
  if (status !== 401 || errorCode !== 'Invalid token' || !authStore.token) return
  if (authorization !== `Bearer ${authStore.token}`) return
  authStore.logout()
}
const fetchAuthorization = (input: RequestInfo | URL, init?: RequestInit) =>
  new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined)).get('Authorization')

// Les réponses de l'API ferment l'écran plus tôt (serveur réveillé) ; une erreur réseau pendant
// l'écran fait recharger la page au réveil. Une requête lente n'affiche plus l'écran.
window.fetch = async (...args: Parameters<typeof fetch>) => {
  const tracked = !(args[1]?.body instanceof FormData) && isApiRequest(args[0])
  try {
    const response = await _originalFetch(...args)
    if (tracked) coldStartStore.onRequestEnd(true)
    // Une bonne partie de l'app (liste des albums…) passe par fetch et non axios : même déconnexion
    // que l'intercepteur axios plus bas, avant que l'appelant n'affiche son message d'erreur.
    if (response.status === 401 && isApiRequest(args[0])) {
      const body = await response.clone().json().catch(() => null)
      endSessionIfRejected(401, body?.error, fetchAuthorization(args[0], args[1]))
    }
    return response
  } catch (error) {
    if (tracked) coldStartStore.onRequestEnd(false)
    throw error
  }
}

// Même suivi pour les requêtes axios (session, likes, commentaires… : une grande partie de l'app),
// qui ne passent pas par fetch — sinon un réveil du serveur pendant lequel seules des requêtes
// axios attendent n'afficherait pas l'écran de démarrage. Mêmes exclusions (uploads, autres sites).
const { default: axios } = await import('axios')
const isTrackedAxios = (config?: { baseURL?: string; url?: string; data?: unknown }) =>
  !!config && !(config.data instanceof FormData) && isApiRequest(`${config.baseURL ?? ''}${config.url ?? ''}`)
axios.interceptors.response.use(
  (response) => {
    if (isTrackedAxios(response.config)) coldStartStore.onRequestEnd(true)
    return response
  },
  (error) => {
    // Réponse HTTP reçue (même en erreur) = serveur réveillé ; sinon erreur réseau.
    if (isTrackedAxios(error?.config)) coldStartStore.onRequestEnd(!!error?.response)
    // Session coupée côté serveur : cf. endSessionIfRejected. Pas pour un mauvais mot de passe à la
    // connexion (même code 401, autre message).
    const headers = error?.config?.headers
    endSessionIfRejected(error?.response?.status, error?.response?.data?.error, headers?.get?.('Authorization') ?? headers?.Authorization)
    return Promise.reject(error)
  }
)

app.mount('#app')
// App affichée : désarme le filet anti-écran blanc de index.html.
document.documentElement.dataset.pmBooted = '1'
