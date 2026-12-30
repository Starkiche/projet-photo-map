<template>
  <!-- Photos d'un jour (onglet Notes de l'album). PC : petite grille justifiée, même calcul que la
       grille de l'onglet Photos (composables/photos/justifiedLayout.ts) ; mobile : 3 colonnes de
       carrés. Limitée à `maxRows` rangées : la dernière vignette affichée porte « +N » et ouvre la
       visionneuse sur toutes les photos du jour. -->
  <div ref="grid" class="note-photos" :class="{ 'note-photos--mobile': mobile }">
    <template v-if="mobile">
      <div class="note-photos__squares">
        <button
          v-for="(photo, index) in mobileShown"
          :key="photo.id"
          type="button"
          class="note-photos__item"
          :aria-label="moreLabel(index) ?? 'Ouvrir la photo'"
          @click="emit('open', index)"
        >
          <img class="note-photos__img" :src="photo.gridThumb || srcOf(photo)" alt="" loading="lazy" decoding="async" draggable="false" />
          <VideoBadge v-if="photo.type === 'video'" :duration="photo.duration" />
          <span v-if="moreLabel(index)" class="note-photos__more">+{{ hiddenCount }}</span>
        </button>
      </div>
    </template>
    <template v-else>
      <div v-for="row in rows" :key="row.start" class="note-photos__row" :class="{ 'note-photos__row--partial': !row.filled }">
        <button
          v-for="item in row.items"
          :key="item.photo.id"
          type="button"
          class="note-photos__item"
          :style="itemStyle(item.ratio, row)"
          :aria-label="moreLabel(item.index) ?? 'Ouvrir la photo'"
          @click="emit('open', item.index)"
        >
          <img class="note-photos__img" :src="justifiedPhotoSrc(item.photo, row.height)" alt="" loading="lazy" decoding="async" draggable="false" />
          <VideoBadge v-if="item.photo.type === 'video'" :duration="item.photo.duration" />
          <span v-if="moreLabel(item.index)" class="note-photos__more">+{{ hiddenCount }}</span>
        </button>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import VideoBadge from '@/components/app/VideoBadge.vue'
import { computeJustifiedRows, justifiedPhotoSrc, photoRatio, type IJustifiedRow } from '@/composables/photos/justifiedLayout'
import type { IPhoto } from '@/interfaces/IPhoto'
import { computed, onUnmounted, ref, watch } from 'vue'
import { useDisplay } from 'vuetify'

const props = withDefaults(defineProps<{ photos: IPhoto[]; maxRows?: number }>(), { maxRows: 2 })
const emit = defineEmits<{ open: [index: number] }>()

const ROW_HEIGHT = 150
const GAP = 6
const MOBILE_COLUMNS = 3

const { mobile } = useDisplay()

const grid = ref<HTMLDivElement | null>(null)
const width = ref(0)
let observer: ResizeObserver | null = null
watch(grid, (el) => {
  observer?.disconnect()
  if (!el) return
  observer ??= new ResizeObserver((entries) => {
    width.value = Math.floor(entries[0]?.contentRect.width ?? 0)
  })
  observer.observe(el)
})
onUnmounted(() => observer?.disconnect())

const srcOf = (photo: IPhoto) => photo.url || photo.thumb || photo.full

const rows = computed(() => {
  const ratios = props.photos.map((p) => photoRatio(p.largeurPX, p.longueurPX))
  return computeJustifiedRows(ratios, width.value, ROW_HEIGHT, GAP)
    .slice(0, props.maxRows)
    .map((row) => ({
      ...row,
      items: props.photos.slice(row.start, row.start + row.count).map((photo, i) => ({
        photo,
        ratio: ratios[row.start + i]!,
        index: row.start + i
      }))
    }))
})

const mobileShown = computed(() => props.photos.slice(0, props.maxRows * MOBILE_COLUMNS))

const shownCount = computed(() =>
  mobile.value ? mobileShown.value.length : rows.value.reduce((sum, row) => sum + row.count, 0)
)
const hiddenCount = computed(() => props.photos.length - shownCount.value)

// Libellé de la dernière vignette affichée quand des photos restent masquées.
const moreLabel = (index: number) =>
  hiddenCount.value > 0 && index === shownCount.value - 1 ? `Voir les ${props.photos.length} photos du jour` : null

// Même principe que la grille de l'onglet Photos : rangée pleine répartie par flexbox au pixel près,
// dernière rangée incomplète à taille fixe.
const itemStyle = (ratio: number, row: IJustifiedRow) =>
  row.filled
    ? { flexGrow: ratio, flexBasis: 0, aspectRatio: String(ratio) }
    : { width: `${ratio * row.height}px`, height: `${row.height}px` }
</script>

<style scoped>
.note-photos {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.note-photos__row {
  display: flex;
  gap: 6px;
}

.note-photos__row--partial .note-photos__item {
  flex: none;
}

.note-photos__squares {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 3px;
}

.note-photos__squares .note-photos__item {
  aspect-ratio: 1;
}

.note-photos__item {
  position: relative;
  min-width: 0;
  max-width: 100%;
  padding: 0;
  border: none;
  overflow: hidden;
  border-radius: var(--pm-radius-sm);
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
  cursor: pointer;
}

.note-photos--mobile .note-photos__item {
  border-radius: var(--pm-radius-xs);
}

.note-photos__img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  user-select: none;
  transition: transform 0.35s ease;
}

.note-photos__item:hover .note-photos__img {
  transform: scale(1.04);
}

/* « +N » : voile sombre sur la dernière vignette affichée. */
.note-photos__more {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(var(--v-theme-pmBlack), var(--pm-alpha-50));
  color: rgb(var(--v-theme-pmWhite));
  font-size: var(--pm-text-xl);
  font-weight: 700;
  transition: background 0.2s ease;
}

.note-photos__item:hover .note-photos__more {
  background: rgba(var(--v-theme-pmBlack), var(--pm-alpha-60));
}
</style>
