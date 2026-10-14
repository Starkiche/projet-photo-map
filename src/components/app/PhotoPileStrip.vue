<template>
  <!-- Bandeau des photos d'une pile (comme la carte de la galerie du téléphone) : toutes les photos
       en miniatures, défilables horizontalement (swipe / molette). Styles : photoPile.scss. Le
       parent l'entoure d'un <transition name="photo-strip"> pour l'apparition. -->
  <div class="photo-strip">
    <div class="photo-strip__header">
      <span class="photo-strip__title">{{ items.length }} photos</span>
      <div class="d-flex ga-1">
        <button v-if="canZoom" type="button" class="photo-strip__icon-btn" title="Zoomer ici" @click="emit('zoom')">
          <v-icon :icon="mdiMagnifyPlusOutline" size="20" color="white" />
        </button>
        <button type="button" class="photo-strip__icon-btn" title="Fermer" @click="emit('close')">
          <v-icon :icon="mdiClose" size="20" color="white" />
        </button>
      </div>
    </div>
    <div class="photo-strip__list" @wheel="onWheel">
      <button
        v-for="(item, index) in items"
        :key="item.key"
        type="button"
        class="photo-strip__item"
        @click="emit('select', index)"
      >
        <img :src="item.src" alt="" loading="lazy" decoding="async" draggable="false" />
        <span v-if="loadingKey === item.key" class="photo-strip__item-loader">
          <v-progress-circular indeterminate color="white" size="22" width="2" />
        </span>
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { mdiClose, mdiMagnifyPlusOutline } from '@mdi/js'

export interface IPhotoPileStripItem {
  key: string | number
  src: string
}

defineProps<{ items: IPhotoPileStripItem[]; canZoom?: boolean; loadingKey?: string | number | null }>()

const emit = defineEmits<{
  select: [index: number]
  zoom: []
  close: []
}>()

// Molette verticale → défilement horizontal du bandeau (desktop, souris sans molette latérale).
const onWheel = (e: WheelEvent) => {
  if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return
  e.preventDefault()
  ;(e.currentTarget as HTMLElement).scrollLeft += e.deltaY
}
</script>
