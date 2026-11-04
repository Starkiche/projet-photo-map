import { onBeforeUnmount, ref, watch, type Ref } from 'vue'

// Page « plein cadre » demandée par une vue, sans route dédiée (ex : onglet Calendrier d'un voyage
// sur PC) : pas de défilement de la page (#main) ni de pied de page, c'est le contenu qui défile
// lui-même. Lu par AppLayoutDefault.vue (comme meta.hideFooter / l'onglet Globe d'Explorer).
const fullHeight = ref(false)

export const isPageFullHeight = () => fullHeight

// Tant que `active` est vrai (et jusqu'au démontage de la vue qui l'appelle).
export const usePageFullHeight = (active: Ref<boolean>) => {
  watch(
    active,
    (value) => {
      fullHeight.value = value
      // La page ne défile plus : remise en haut (sinon bloquée là où elle était).
      if (value) document.getElementById('main')?.scrollTo({ top: 0 })
    },
    { immediate: true }
  )
  onBeforeUnmount(() => (fullHeight.value = false))
}
