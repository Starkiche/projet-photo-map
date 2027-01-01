<template>
  <div class="albums-row" :class="{ 'albums-row--styled': styled }">
    <div ref="scroller" :data-scroll-row="scrollKey" class="albums-row__scroller" @scroll.passive="updateArrows">
      <slot />
    </div>
    <PmIconBtn v-if="!mobile && arrows.left" class="albums-row__arrow albums-row__arrow--left" :icon="mdiChevronLeft" label="Albums précédents" variant="frost" @click="scroll(-1)" />
    <PmIconBtn v-if="!mobile && arrows.right" class="albums-row__arrow albums-row__arrow--right" :icon="mdiChevronRight" label="Albums suivants" variant="frost" @click="scroll(1)" />
  </div>
</template>

<script setup lang="ts">
// Albums d'une année ou d'un pays sur une seule ligne (VoyagesListPage.vue) : on la fait glisser au
// doigt, ou avec les flèches sur PC. Contenu : des tuiles AlbumListRow, ou AlbumStyledTile (`styled`).
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import { mdiChevronLeft, mdiChevronRight } from '@mdi/js'
import { onBeforeUnmount, onMounted, onUpdated, reactive, ref } from 'vue'
import { useDisplay } from 'vuetify'

defineProps<{
  // Albums avec leur design : cartes plus larges (`--tile-w`), et plus de place autour pour ce qui dépasse.
  styled?: boolean
  // Retrouver la ligne au même endroit au retour arrière (scrollRestore.ts).
  scrollKey?: string
}>()

const { mobile } = useDisplay()
const scroller = ref<HTMLElement | null>(null)
const arrows = reactive({ left: false, right: false })

const updateArrows = () => {
  const el = scroller.value
  if (!el) return
  arrows.left = el.scrollLeft > 4
  arrows.right = el.scrollLeft + el.clientWidth < el.scrollWidth - 4
}

// Un peu moins d'une largeur : le dernier album visible reste en vue.
const scroll = (direction: 1 | -1) => {
  const el = scroller.value
  el?.scrollBy({ left: direction * Math.max(el.clientWidth * 0.85, 200), behavior: 'smooth' })
}

const resizeObserver = new ResizeObserver(updateArrows)
onMounted(() => scroller.value && resizeObserver.observe(scroller.value))
onUpdated(updateArrows)
onBeforeUnmount(() => resizeObserver.disconnect())
</script>

<style scoped>
.albums-row {
  position: relative;
}

/* Marges verticales : place pour la bordure et l'ombre des tuiles, sinon coupées par le défilement. */
.albums-row__scroller {
  display: flex;
  gap: 12px;
  padding: 4px 16px 12px;
  overflow-x: auto;
  overscroll-behavior-x: contain;
  scroll-snap-type: x proximity;
  scroll-padding-inline: 16px;
  scrollbar-width: none;
}

.albums-row__scroller::-webkit-scrollbar {
  display: none;
}

/* Deux tuiles et le bord de la suivante sur téléphone : on voit que la ligne défile. */
.albums-row__scroller > :deep(*) {
  flex: 0 0 min(42vw, 220px);
  min-width: 0;
  scroll-snap-align: start;
}

/* Marges : scotch du polaroïd en haut, pages, signet et ombre des livres en bas. */
.albums-row--styled .albums-row__scroller {
  align-items: flex-start;
  padding-block: 20px 40px;
  overflow-y: hidden;
}

.albums-row--styled .albums-row__scroller > :deep(*) {
  flex-basis: min(80vw, var(--tile-w, 260px));
  margin-inline: 0;
}

.albums-row__arrow {
  position: absolute;
  top: 50%;
  z-index: 2;
  translate: 0 -50%;
}

.albums-row__arrow--left {
  left: 8px;
}

.albums-row__arrow--right {
  right: 8px;
}
</style>
