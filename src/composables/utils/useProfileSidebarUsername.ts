import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'

// Repli utilisé uniquement par les routes qui affichent la sidebar profil (meta.showProfileSidebar)
// sans porter elles-mêmes de paramètre `:username` — aujourd'hui uniquement /album/:folder
// (VOYAGE_CONSULT), qui n'identifie l'album que par son dossier. Rempli par VoyageConsultPage.vue
// une fois le propriétaire de l'album connu (chargement asynchrone), lu par AppProfileSidebar.vue /
// AppProfileMobileTabs.vue en repli quand `route.params.username` est absent — ne change rien pour
// les autres pages profil, qui ont toutes déjà ce paramètre dans leur route.
const fallbackUsername = ref('')

export const useProfileSidebarUsername = () => {
  const route = useRoute()
  return computed(() => (route.params.username as string) || fallbackUsername.value)
}

export const setProfileSidebarFallbackUsername = (username: string) => {
  fallbackUsername.value = username
}
