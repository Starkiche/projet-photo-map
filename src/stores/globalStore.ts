import { defineStore } from 'pinia'
import { ref } from 'vue'

export const useGlobalStore = defineStore('globalStore', () => {
  const is_loading = ref<boolean>(false)
  const is_connection_not_allowed_exception = ref<boolean>(false)
  const toggle_sidebar = ref<boolean>(false)
  const toggle_sidebar_bis = ref<boolean>(false)
  const toggle_nav_mobile = ref<boolean>(false)
  const pagination_max_page = ref<number>(1)
  const pagination_totalResults = ref<number | null>(0)
  const toggle_refresh = ref<boolean>(false)
  // todo : repenser completement : filteredDocusignTemplateName
  const filteredDocusignTemplateName = ref<string>('')

  const setPagination = (_payload: number) => {
    pagination_max_page.value = _payload
  }

  const resetPagination = () => {
    pagination_max_page.value = 1
    pagination_totalResults.value = null
  }

  const resetSidebar = () => {
    toggle_sidebar.value = false
  }

  const sidebarProps = ref<Record<string, unknown>>({})

  // Permet au composant affiché dans la sidebar (via meta.sidebar.component) de signaler des
  // changements en attente : AppSidebar.vue remplace alors son bouton "Fermer" par "Appliquer",
  // qui déclenche cette action au lieu de simplement fermer la sidebar.
  const sidebarPendingChanges = ref<boolean>(false)
  const sidebarApplyAction = ref<(() => void) | null>(null)

  // Même mécanisme pour le bouton "Réinitialiser les filtres" : visible dans le pied de la
  // sidebar dès qu'un filtre est réellement appliqué (pas seulement en cours de saisie).
  const sidebarShowReset = ref<boolean>(false)
  const sidebarResetAction = ref<(() => void) | null>(null)

  // Libellé du bouton d'application (ex. « Voir 12 albums ») ; absent = « Appliquer ».
  const sidebarApplyLabel = ref<string | null>(null)
  // Bouton d'application grisé (ex. aucun résultat avec le brouillon de filtres).
  const sidebarApplyDisabled = ref<boolean>(false)

  return {
    is_loading,
    is_connection_not_allowed_exception,
    toggle_sidebar,
    toggle_sidebar_bis,
    toggle_nav_mobile,
    pagination_max_page,
    pagination_totalResults,
    filteredDocusignTemplateName,
    toggle_refresh,
    setPagination,
    resetPagination,
    resetSidebar,
    sidebarProps,
    sidebarPendingChanges,
    sidebarApplyAction,
    sidebarShowReset,
    sidebarResetAction,
    sidebarApplyLabel,
    sidebarApplyDisabled
  }
})
