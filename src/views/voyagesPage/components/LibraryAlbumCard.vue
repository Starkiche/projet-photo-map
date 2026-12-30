<template>
  <div
    ref="cardEl"
    class="lib-card"
    :class="{
      'lib-card--interactive': !arranging && !selectionMode,
      'lib-card--arranging': arranging,
      'lib-card--dimmed': dimmed
    }"
  >
    <!-- Pas de commentaire avant la racine : élément de vuedraggable, il doit n'avoir qu'un seul
         nœud racine (sinon le glisser-déposer plante en dev). Voir le bloc script pour le principe. -->
    <div class="lib-card__zoom">
      <VoyageCard
        :card-infos="voyage"
        :max-width="CARD_NATURAL_WIDTH"
        :min-height="BOOK_MIN_HEIGHT"
        :is-own-profile="isOwnProfile"
        :selectable="selectable && !arranging"
        :selected="selected"
        :selection-mode="selectionMode"
        :compact="compact"
        :cover-ready="near"
        @image-settled="emit('image-settled')"
        @voyage-updated="(v) => emit('voyage-updated', v)"
        @toggle-select="emit('toggle-select')"
        @long-press="emit('long-press')"
      />
    </div>
    <!-- Mode « Ranger » : boutons posés sur la carte (ex. « Placer dans un étage », LibraryShelves.vue). -->
    <div v-if="arranging && $slots.actions" class="lib-card__actions">
      <slot name="actions" />
    </div>
  </div>
</template>

<script setup lang="ts">
// Album posé de face sur une étagère de la bibliothèque (LibraryShelves.vue). C'est la carte de
// l'ancienne grille (VoyageCard.vue, mêmes réglages : 360 px, 420 px de haut au moins), donc avec le
// design choisi pour l'album, toutes ses infos et ses animations. Elle est dessinée à sa taille
// naturelle puis réduite (`zoom`) à la place voulue sur l'étagère ; l'emplacement a une hauteur fixe
// et la carte y est posée en bas, sur la planche.
import { useNearViewport } from '@/composables/utils/useNearViewport'
import { ref } from 'vue'
import type { IVoyage } from '../interfaces/IVoyage'
import VoyageCard from './VoyageCard.vue'

defineProps<{
  voyage: IVoyage
  // Bibliothèque de l'utilisateur connecté : badges de visibilité, personnalisation de la tranche.
  isOwnProfile?: boolean
  selectable?: boolean
  selected?: boolean
  selectionMode?: boolean
  // Ne correspond pas à la recherche ou aux filtres : grisé, l'étagère garde sa forme.
  dimmed?: boolean
  // Mode « Ranger » : la carte se déplace, elle ne s'ouvre pas.
  arranging?: boolean
  // Téléphone : carte allégée (sans lieux, thèmes ni résumé).
  compact?: boolean
}>()

const emit = defineEmits<{
  'image-settled': []
  'voyage-updated': [voyage: IVoyage]
  'toggle-select': []
  'long-press': []
}>()

// Taille naturelle de la carte (largeur : même valeur que dans les calculs de LibraryShelves.vue).
const CARD_NATURAL_WIDTH = 360
const BOOK_MIN_HEIGHT = 420

// Couverture chargée quand la carte approche de l'écran (une bibliothèque en compte des dizaines).
const cardEl = ref<HTMLElement | null>(null)
const near = useNearViewport(cardEl)
</script>

<style scoped>
.lib-card {
  position: relative;
  display: flex;
  flex: none;
  flex-direction: column;
  justify-content: flex-end;
  width: var(--lib-card-w, 360px);
  height: var(--lib-card-h, 480px);
  transform-origin: bottom center;
  transition:
    transform 0.18s ease,
    opacity 0.2s ease,
    filter 0.2s ease;
}

.lib-card__zoom {
  zoom: var(--lib-zoom, 1);
}

.lib-card--interactive:hover {
  z-index: 3;
  transform: translateY(-8px);
}

/* Mode « Ranger » : c'est l'emplacement qu'on attrape, la carte ne réagit plus. */
.lib-card--arranging {
  cursor: grab;
}

.lib-card--arranging .lib-card__zoom {
  pointer-events: none;
}

/* Centrés sur la couverture de la carte. */
.lib-card__actions {
  position: absolute;
  top: 28%;
  left: 50%;
  z-index: 2;
  transform: translateX(-50%);
}

.lib-card--dimmed {
  opacity: var(--pm-alpha-25);
  filter: grayscale(1);
}

@media (prefers-reduced-motion: reduce) {
  .lib-card {
    transition: none;
  }

  .lib-card--interactive:hover {
    transform: none;
  }
}
</style>
