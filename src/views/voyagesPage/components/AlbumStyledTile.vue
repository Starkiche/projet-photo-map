<template>
  <div ref="tileEl" class="album-styled-tile" :style="{ '--tile-w': `${width}px` }">
    <VoyageCard
      v-if="near"
      :card-infos="voyage"
      :max-width="width"
      :image-height="BOOK_IMAGE_HEIGHT"
      :min-height="BOOK_MIN_HEIGHT"
      :is-own-profile="isOwnProfile"
      :selectable="selectable"
      :selected="selected"
      :selection-mode="selectionMode"
      @voyage-updated="(updated) => emit('voyage-updated', updated)"
      @toggle-select="emit('toggle-select')"
      @long-press="emit('long-press')"
    />
    <SkeletonBlock v-else :height="`${BOOK_MIN_HEIGHT}px`" radius="12px" />
  </div>
</template>

<script setup lang="ts">
// Album avec le design choisi par son créateur (livre, polaroïd, carte postale…, VoyageCard.vue), sur la
// page Albums quand « Affichage simplifié » est désactivé (sinon : AlbumListRow.vue).
import SkeletonBlock from '@/components/app/SkeletonBlock.vue'
import { useNearViewport } from '@/composables/utils/useNearViewport'
import { computed, ref } from 'vue'
import type { IVoyage } from '../interfaces/IVoyage'
import { resolveAlbumCardStyle } from '../constants/albumCardStyles'
import VoyageCard from './VoyageCard.vue'

const props = defineProps<{
  voyage: IVoyage
  isOwnProfile?: boolean
  selectable?: boolean
  selected?: boolean
  selectionMode?: boolean
}>()

const emit = defineEmits<{
  'voyage-updated': [voyage: IVoyage]
  'toggle-select': []
  'long-press': []
}>()

// Cartes en hauteur ; la carte postale, en largeur par nature, garde la place de son texte.
const width = computed(() => (resolveAlbumCardStyle(props.voyage.cardStyle) === 'postcard' ? 300 : 260))
// Livres : photo basse, pour des cartes peu hautes.
const BOOK_IMAGE_HEIGHT = 140
const BOOK_MIN_HEIGHT = 290

// Carte dessinée seulement quand elle approche de l'écran (bloc gris en attendant) : elle est lourde, et
// les dessiner toutes d'un coup figeait la page au changement d'affichage.
const tileEl = ref<HTMLElement | null>(null)
const near = useNearViewport(tileEl)
</script>

<style scoped>
/* `isolation` : la case de sélection de la carte ne passe pas au-dessus de la barre de recherche collante. */
.album-styled-tile {
  width: min(var(--tile-w), 100%);
  min-width: 0;
  margin-inline: auto;
  isolation: isolate;
}
</style>
