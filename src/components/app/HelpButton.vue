<template>
  <div
    v-if="HELP_BUTTONS_ENABLED && !authStore.user?.hideTutorials"
    class="help-btn-wrapper"
    :class="{ 'help-btn-wrapper--base': !raised, 'help-btn-wrapper--extra-raised': raised && extraRaised }"
  >
    <svg class="help-ring" width="56" height="56" viewBox="0 0 56 56">
      <circle class="help-ring__circle" cx="28" cy="28" r="26" fill="none" stroke-width="3" />
    </svg>
    <v-btn :icon="mdiHelp" class="help-btn" size="44" variant="elevated" color="grey900" @click="openTutorial" />
  </div>
</template>

<script setup lang="ts">
import ModalPageTutorial from './ModalPageTutorial.vue'
import { useAuthStore } from '@/stores/authStore'
import useModalStore from '@/stores/modalStore'
import { mdiHelp } from '@mdi/js'

// Boutons d'aide masqués sur toutes les pages (demande explicite). Les pages gardent leur
// <HelpButton> et les tutoriels restent en base : repasser à `true` suffit pour les réafficher.
const HELP_BUTTONS_ENABLED = false

const authStore = useAuthStore()

// `raised` (par défaut) empile le bouton juste au-dessus de ScrollToTopButton (même page).
// Sur une page sans bouton de scroll (adresses, globe, explorer), `raised: false` le ramène à la
// position basse habituelle du bouton de scroll, pour ne pas laisser un vide sous lui.
// `extraRaised` ajoute un cran supplémentaire au-dessus de la position "raised" — pour les pages où
// un 3e bouton flottant (ex: "Ajouter un album") vient s'insérer entre celui-ci et ScrollToTopButton
// (voir VoyagesListPage.vue).
const props = withDefaults(defineProps<{ pageKey: string; raised?: boolean; extraRaised?: boolean }>(), {
  raised: true,
  extraRaised: false
})
const { open } = useModalStore()

const openTutorial = () => {
  open({ component: ModalPageTutorial, componentProps: { pageKey: props.pageKey } })
}
</script>

<style scoped>
/* Même position/dimensions que ScrollToTopButton.vue, juste au-dessus (56px de haut + 10px
   d'écart) pour ne jamais se superposer quand les deux sont affichés sur la même page. */
.help-btn-wrapper {
  position: fixed !important;
  bottom: calc(var(--fab-bottom, 24px) + var(--fab-step, 66px));
  right: 16px;
  width: 56px;
  height: 56px;
  z-index: 1000;
}

/* Anneau statique (pas de progression à afficher, contrairement au scroll) — même taille et
   même construction que .scroll-progress-ring dans ScrollToTopButton.vue, pour occuper
   exactement le même espace visuel plutôt qu'une simple bordure plus petite sur le bouton. */
.help-ring {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

.help-ring__circle {
  /* Même gris que .scroll-progress-ring__track dans ScrollToTopButton.vue (piste vide, avant
     tout scroll) — pour rester visuellement cohérent avec l'état "à zéro" de cet autre bouton. */
  stroke: rgba(128, 128, 128, 0.25);
}

.help-btn {
  position: absolute;
  top: 6px;
  left: 6px;
}

/* Étages des boutons flottants (`--fab-bottom` / `--fab-step`, calculés par AppLayoutDefault.vue
   d'après les barres fixes du bas) : base = 1er étage, par défaut ("raised") = 2e, extra-raised = 3e. */
.help-btn-wrapper--base {
  bottom: var(--fab-bottom, 24px);
}

.help-btn-wrapper--extra-raised {
  bottom: calc(var(--fab-bottom, 24px) + 2 * var(--fab-step, 66px));
}
</style>
