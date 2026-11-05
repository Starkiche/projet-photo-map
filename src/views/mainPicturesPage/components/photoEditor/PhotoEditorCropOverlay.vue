<template>
  <!-- Cadre de recadrage posé sur l'image entière (onglet Recadrer) : on déplace le cadre en le
       faisant glisser, on le redimensionne par ses coins, en gardant le format choisi. Zone hors
       cadre assombrie, grille des tiers dans le cadre. -->
  <div ref="rootRef" class="crop-overlay">
    <div class="crop-overlay__box" :style="boxStyle" @pointerdown="startDrag($event, 'move')">
      <div class="crop-overlay__grid" :class="{ 'crop-overlay__grid--fine': fineGrid }" />
      <span
        v-for="corner in CORNERS"
        :key="corner"
        class="crop-overlay__corner"
        :class="`crop-overlay__corner--${corner}`"
        @pointerdown.stop="startDrag($event, corner)"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import type { ICropRect } from './photoEditTypes'

type Corner = 'nw' | 'ne' | 'sw' | 'se'
type DragMode = Corner | 'move'

const CORNERS: Corner[] = ['nw', 'ne', 'sw', 'se']
// Taille minimale du cadre, en fraction du côté de l'image.
const MIN_SIZE = 0.08

const props = defineProps<{
  crop: ICropRect
  // Rapport largeur / hauteur imposé (pixels), null = libre.
  ratio: number | null
  // Taille du cadre en pixels (pour convertir le rapport en fractions).
  frameWidth: number
  frameHeight: number
  // Grille plus fine (pendant le redressement).
  fineGrid?: boolean
}>()

const emit = defineEmits<{
  'update:crop': [crop: ICropRect]
  commit: []
}>()

const rootRef = ref<HTMLElement>()

const boxStyle = computed(() => ({
  left: `${props.crop.x * 100}%`,
  top: `${props.crop.y * 100}%`,
  width: `${props.crop.w * 100}%`,
  height: `${props.crop.h * 100}%`
}))

let drag: { mode: DragMode; startX: number; startY: number; start: ICropRect; pointerId: number } | null = null

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))

const startDrag = (event: PointerEvent, mode: DragMode) => {
  event.preventDefault()
  ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
  drag = { mode, startX: event.clientX, startY: event.clientY, start: { ...props.crop }, pointerId: event.pointerId }
  window.addEventListener('pointermove', onMove)
  window.addEventListener('pointerup', endDrag)
  window.addEventListener('pointercancel', endDrag)
}

const onMove = (event: PointerEvent) => {
  if (!drag || event.pointerId !== drag.pointerId || !rootRef.value) return
  const rect = rootRef.value.getBoundingClientRect()
  const dx = (event.clientX - drag.startX) / rect.width
  const dy = (event.clientY - drag.startY) / rect.height
  const s = drag.start

  if (drag.mode === 'move') {
    emit('update:crop', { ...s, x: clamp(s.x + dx, 0, 1 - s.w), y: clamp(s.y + dy, 0, 1 - s.h) })
    return
  }

  // Coin opposé fixe ; le coin tiré suit le doigt, sans sortir de l'image.
  const east = drag.mode === 'ne' || drag.mode === 'se'
  const south = drag.mode === 'sw' || drag.mode === 'se'
  const anchorX = east ? s.x : s.x + s.w
  const anchorY = south ? s.y : s.y + s.h
  const px = clamp((east ? s.x + s.w : s.x) + dx, 0, 1)
  const py = clamp((south ? s.y + s.h : s.y) + dy, 0, 1)
  let w = Math.max(MIN_SIZE, Math.abs(px - anchorX))
  let h = Math.max(MIN_SIZE, Math.abs(py - anchorY))
  const maxW = east ? 1 - anchorX : anchorX
  const maxH = south ? 1 - anchorY : anchorY

  if (props.ratio) {
    // Rapport en fractions du cadre : (w * largeur) / (h * hauteur) = ratio.
    const r = (props.ratio * props.frameHeight) / props.frameWidth
    if (w / h > r) w = h * r
    else h = w / r
    if (w > maxW) {
      w = maxW
      h = w / r
    }
    if (h > maxH) {
      h = maxH
      w = h * r
    }
  } else {
    w = Math.min(w, maxW)
    h = Math.min(h, maxH)
  }

  emit('update:crop', { x: east ? anchorX : anchorX - w, y: south ? anchorY : anchorY - h, w, h })
}

const endDrag = () => {
  if (!drag) return
  drag = null
  window.removeEventListener('pointermove', onMove)
  window.removeEventListener('pointerup', endDrag)
  window.removeEventListener('pointercancel', endDrag)
  emit('commit')
}
</script>

<style scoped>
.crop-overlay {
  position: absolute;
  inset: 0;
  /* L'assombrissement hors cadre (ombre géante) s'arrête aux bords de l'image. */
  overflow: hidden;
  touch-action: none;
}

.crop-overlay__box {
  position: absolute;
  box-shadow: 0 0 0 9999px rgba(var(--v-theme-pmBlack), var(--pm-alpha-60));
  outline: 1.5px solid rgba(var(--v-theme-pmWhite), var(--pm-alpha-90));
  cursor: move;
  touch-action: none;
}

/* Grille des tiers (plus fine pendant le redressement). */
.crop-overlay__grid {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background-image:
    linear-gradient(to right, rgba(var(--v-theme-pmWhite), var(--pm-alpha-50)) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(var(--v-theme-pmWhite), var(--pm-alpha-50)) 1px, transparent 1px);
  background-size: 33.333% 33.333%;
  background-position: -1px -1px;
  /* Le reset global du site met background-repeat: no-repeat partout. */
  background-repeat: repeat;
}

.crop-overlay__grid--fine {
  background-size: 11.111% 11.111%;
}

.crop-overlay__corner {
  position: absolute;
  width: 28px;
  height: 28px;
  touch-action: none;
}

.crop-overlay__corner::before {
  content: '';
  position: absolute;
  width: 18px;
  height: 18px;
  border: 0 solid rgb(var(--v-theme-pmWhite));
}

.crop-overlay__corner--nw {
  left: -2px;
  top: -2px;
  cursor: nwse-resize;
}

.crop-overlay__corner--nw::before {
  left: 4px;
  top: 4px;
  border-left-width: 4px;
  border-top-width: 4px;
}

.crop-overlay__corner--ne {
  right: -2px;
  top: -2px;
  cursor: nesw-resize;
}

.crop-overlay__corner--ne::before {
  right: 4px;
  top: 4px;
  border-right-width: 4px;
  border-top-width: 4px;
}

.crop-overlay__corner--sw {
  left: -2px;
  bottom: -2px;
  cursor: nesw-resize;
}

.crop-overlay__corner--sw::before {
  left: 4px;
  bottom: 4px;
  border-left-width: 4px;
  border-bottom-width: 4px;
}

.crop-overlay__corner--se {
  right: -2px;
  bottom: -2px;
  cursor: nwse-resize;
}

.crop-overlay__corner--se::before {
  right: 4px;
  bottom: 4px;
  border-right-width: 4px;
  border-bottom-width: 4px;
}
</style>
