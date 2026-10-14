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
import { createApp } from 'vue'
import App from './App.vue'
import BaseListLoader from './components/ui-kit/feedback/BaseListLoader.vue'
import router from './router'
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

// Intercepteur fetch global pour détecter le cold start Render : une requête qui traîne au-delà
// du délai du store est supposée réveiller un serveur endormi. Les uploads (FormData — création
// d'album, ajout de photos...) sont volontairement exclus : leur durée dépend de la taille réelle
// du transfert et du traitement des photos (sharp, envoi R2), pas de l'état du serveur — sans cette
// exclusion, le message "Le serveur démarre..." apparaissait à tort en plein milieu d'un upload de
// plusieurs photos qui prend simplement plus de quelques secondes.
const { useColdStartStore } = await import('@/stores/coldStartStore')
const coldStartStore = useColdStartStore()
const _originalFetch = window.fetch
window.fetch = async (...args: Parameters<typeof fetch>) => {
  const isUpload = args[1]?.body instanceof FormData
  if (!isUpload) coldStartStore.onRequestStart()
  try {
    const response = await _originalFetch(...args)
    if (!isUpload) coldStartStore.onRequestEnd()
    return response
  } catch (error) {
    if (!isUpload) coldStartStore.onRequestEnd()
    throw error
  }
}

app.mount('#app')
