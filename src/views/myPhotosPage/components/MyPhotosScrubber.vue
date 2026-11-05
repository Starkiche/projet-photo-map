<template>
  <!-- Barre de défilement rapide (à droite, PC et mobile) : poignée à attraper et glisser jusqu'au
       mois voulu, une bulle indique le mois atteint. Sur PC, toute la barre est cliquable et les
       années s'affichent au survol ; sur mobile, seule la poignée s'attrape (le bord de l'écran
       reste libre pour faire défiler normalement). Rien n'est chargé pendant le glissement : la page
       charge les photos quand le défilement s'arrête. -->
  <div
    v-if="maxScroll > 0"
    ref="trackEl"
    class="my-photos-scrubber"
    :class="{ 'is-active': isDragging || isHovered, 'is-mobile': mobile }"
    :style="{ top: `${trackTop}px`, height: `${trackHeight}px` }"
    @pointerdown="onTrackPointerDown"
    @pointerenter="isHovered = !mobile"
    @pointerleave="isHovered = false"
  >
    <span
      v-for="year in yearMarks"
      :key="year.label"
      class="my-photos-scrubber__year"
      :style="{ top: `${year.top}px` }"
    >
      {{ year.label }}
    </span>
    <div
      class="my-photos-scrubber__handle"
      :style="{ transform: `translateY(${handleTop}px)` }"
      @pointerdown.stop="onHandlePointerDown"
      @pointermove="onPointerMove"
      @pointerup="onPointerUp"
      @pointercancel="onPointerUp"
    >
      <v-icon :icon="mdiUnfoldMoreHorizontal" size="18" />
      <span v-if="isDragging && bubbleLabel" class="my-photos-scrubber__bubble">{{ bubbleLabel }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { sectionAt, type IMyPhotosLayout } from '@/composables/photos/myPhotosLayout'
import { mdiUnfoldMoreHorizontal } from '@mdi/js'
import { computed, ref } from 'vue'

interface IProps {
  layout: IMyPhotosLayout
  // Défilement de la page (#main) et position de la grille dans la page.
  scrollTop: number
  maxScroll: number
  gridOffset: number
  trackTop: number
  trackHeight: number
  mobile: boolean
}
const props = defineProps<IProps>()
const emit = defineEmits<{ seek: [scrollTop: number] }>()

const HANDLE_HEIGHT = 40
const YEAR_MIN_GAP = 22

const trackEl = ref<HTMLElement>()
const isDragging = ref(false)
const isHovered = ref(false)
// Position (0 → 1) imposée pendant le glissement : la poignée suit le doigt sans attendre le défilement.
const dragFraction = ref(0)

const usable = computed(() => Math.max(1, props.trackHeight - HANDLE_HEIGHT))
const fraction = computed(() =>
  isDragging.value ? dragFraction.value : Math.min(1, Math.max(0, props.scrollTop / props.maxScroll))
)
const handleTop = computed(() => fraction.value * usable.value)

// Une étiquette par année, à la hauteur de son 1er mois ; sautée si trop près de la précédente.
const yearMarks = computed(() => {
  const marks: { label: string; top: number }[] = []
  let lastYear = ''
  let lastTop = -Infinity
  for (const section of props.layout.sections) {
    const year = section.key ? section.key.slice(0, 4) : 'Sans date'
    if (year === lastYear) continue
    lastYear = year
    const top = Math.min(1, (props.gridOffset + section.top) / props.maxScroll) * usable.value + HANDLE_HEIGHT / 2
    if (top - lastTop < YEAR_MIN_GAP) continue
    marks.push({ label: year, top })
    lastTop = top
  }
  return marks
})

const bubbleLabel = computed(
  () => sectionAt(props.layout, fraction.value * props.maxScroll - props.gridOffset + 1)?.label ?? ''
)

const seekToClientY = (clientY: number) => {
  const rect = trackEl.value?.getBoundingClientRect()
  if (!rect) return
  dragFraction.value = Math.min(1, Math.max(0, (clientY - rect.top - HANDLE_HEIGHT / 2) / usable.value))
  emit('seek', dragFraction.value * props.maxScroll)
}

const startDrag = (e: PointerEvent) => {
  e.preventDefault()
  ;(e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId)
  isDragging.value = true
  dragFraction.value = fraction.value
}

const onHandlePointerDown = (e: PointerEvent) => startDrag(e)

// PC : un clic sur la barre y saute directement, puis on peut continuer à glisser.
const onTrackPointerDown = (e: PointerEvent) => {
  if (props.mobile) return
  const handle = trackEl.value?.querySelector<HTMLElement>('.my-photos-scrubber__handle')
  if (!handle) return
  e.preventDefault()
  handle.setPointerCapture?.(e.pointerId)
  isDragging.value = true
  seekToClientY(e.clientY)
}

const onPointerMove = (e: PointerEvent) => {
  if (isDragging.value) seekToClientY(e.clientY)
}

const onPointerUp = () => {
  isDragging.value = false
}
</script>

<style scoped>
.my-photos-scrubber {
  position: fixed;
  right: 0;
  width: 28px;
  z-index: 5;
  cursor: pointer;
  touch-action: none;
  user-select: none;
}

.my-photos-scrubber.is-mobile {
  cursor: default;
  pointer-events: none;
}

.my-photos-scrubber__handle {
  position: absolute;
  top: 0;
  right: 4px;
  width: 22px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: var(--pm-radius-md);
  background: rgb(var(--v-theme-surface));
  color: rgb(var(--v-theme-on-surface));
  box-shadow: var(--pm-shadow-strong);
  opacity: var(--pm-alpha-90);
  cursor: grab;
  touch-action: none;
  pointer-events: auto;
}

.my-photos-scrubber.is-active .my-photos-scrubber__handle {
  opacity: 1;
}

.my-photos-scrubber__year {
  position: absolute;
  right: 30px;
  transform: translateY(-50%);
  padding: 1px 6px;
  border-radius: var(--pm-radius-sm);
  font-size: var(--pm-text-xs);
  white-space: nowrap;
  background: rgb(var(--v-theme-surface));
  color: rgb(var(--v-theme-on-surface));
  box-shadow: var(--pm-shadow-sm);
  opacity: 0;
  transition: opacity 0.15s ease;
  pointer-events: none;
}

.my-photos-scrubber.is-active .my-photos-scrubber__year {
  opacity: 1;
}

.my-photos-scrubber__bubble {
  position: absolute;
  right: 32px;
  top: 50%;
  transform: translateY(-50%);
  padding: 6px 12px;
  border-radius: var(--pm-radius-lg);
  font-size: var(--pm-text-md);
  font-weight: 600;
  white-space: nowrap;
  background: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-on-primary));
  box-shadow: var(--pm-shadow-strong);
  pointer-events: none;
}
</style>
