import { ref } from 'vue'

export const PROFILE_SIDEBAR_WIDTH = 240
export const PROFILE_SIDEBAR_RAIL_WIDTH = 84

// Singleton (pas une factory) : partagé entre AppProfileSidebar.vue et AppExploreSidebar.vue (qui
// l'écrivent, seules à afficher le bouton de réduction — jamais affichées en même temps, une seule
// préférence de repli suffit) et toute page dont la mise en page dépend de la largeur réelle de
// cette sidebar — ex: AdressesPage.vue, dont le panneau "Filtres" est en `position: fixed` et doit
// donc rester aligné sur son bord droit plutôt que se baser sur une largeur figée.
const isCollapsed = ref(false)

export const useProfileSidebarCollapsed = () => isCollapsed
