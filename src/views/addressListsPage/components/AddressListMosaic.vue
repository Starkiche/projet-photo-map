<template>
  <div class="list-mosaic" :class="`list-mosaic--${Math.min(photos.length, 4)}`">
    <!-- Mosaïque des photos d'une liste d'adresses (carte d'Explorer, bandeau du détail) : 1 à 4
         photos, disposition selon leur nombre ; sans photo, un dégradé avec l'icône des listes. -->
    <img
      v-for="(src, index) in photos.slice(0, 4)"
      :key="src"
      :src="src"
      alt=""
      loading="lazy"
      class="list-mosaic__photo"
      :class="`list-mosaic__photo--${index}`"
    />
    <div v-if="!photos.length" class="list-mosaic__empty">
      <v-icon :icon="mdiMapMarkerMultipleOutline" size="48" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { mdiMapMarkerMultipleOutline } from '@mdi/js'

defineProps<{ photos: string[] }>()
</script>

<style scoped>
.list-mosaic {
  position: relative;
  display: grid;
  gap: 2px;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
}

.list-mosaic--1 {
  grid-template: 1fr / 1fr;
}

.list-mosaic--2 {
  grid-template: 1fr / 1fr 1fr;
}

/* 3 photos : une grande à gauche, deux empilées à droite. */
.list-mosaic--3 {
  grid-template: 1fr 1fr / 1.4fr 1fr;
}

.list-mosaic--3 .list-mosaic__photo--0 {
  grid-row: 1 / 3;
}

.list-mosaic--4 {
  grid-template: 1fr 1fr / 1fr 1fr;
}

.list-mosaic__photo {
  width: 100%;
  height: 100%;
  min-height: 0;
  object-fit: cover;
  display: block;
}

.list-mosaic__empty {
  display: grid;
  place-items: center;
  width: 100%;
  height: 100%;
  color: rgba(var(--v-theme-pmWhite), var(--pm-alpha-90));
  background:
    radial-gradient(120% 140% at 0% 0%, rgba(var(--v-theme-pmWhite), var(--pm-alpha-18)) 0%, transparent 55%),
    linear-gradient(135deg, rgb(var(--v-theme-pmForest)) 0%, rgb(var(--v-theme-primary)) 60%, rgb(var(--v-theme-pmSage)) 100%);
}
</style>
