<template>
  <!-- Barre de progression fine en haut de l'écran (remplace l'ancien écran de chargement plein
       page) : pilotée par loaderStore (changements de page, chargements des pages). Elle avance
       vite puis de plus en plus lentement vers 90 %, se complète à la fin du chargement et s'efface.
       Ne cache rien : la page et la navigation restent utilisables. -->
  <div
    class="top-progress"
    :class="{ 'top-progress--visible': visible }"
    role="progressbar"
    aria-label="Chargement"
    :aria-hidden="!visible"
  >
    <div class="top-progress__bar" :style="{ transform: `scaleX(${progress / 100})` }" />
  </div>
</template>

<script setup lang="ts">
import { useLoaderStore } from '@/stores/loaderStore'
import { storeToRefs } from 'pinia'
import { onBeforeUnmount, ref, watch } from 'vue'

const { isLoading } = storeToRefs(useLoaderStore())

const visible = ref(false)
const progress = ref(0)
let trickle: ReturnType<typeof setInterval> | undefined
let fadeTimer: ReturnType<typeof setTimeout> | undefined

const start = () => {
  clearTimeout(fadeTimer)
  if (!visible.value) progress.value = 0
  visible.value = true
  // Petit bond initial, puis on se rapproche de 90 % sans jamais l'atteindre.
  requestAnimationFrame(() => (progress.value = Math.max(progress.value, 15)))
  clearInterval(trickle)
  trickle = setInterval(() => {
    progress.value += (90 - progress.value) * 0.08
  }, 200)
}

const finish = () => {
  clearInterval(trickle)
  if (!visible.value) return
  progress.value = 100
  fadeTimer = setTimeout(() => {
    visible.value = false
    fadeTimer = setTimeout(() => (progress.value = 0), 250)
  }, 250)
}

watch(isLoading, (loading) => (loading ? start() : finish()), { immediate: true })

onBeforeUnmount(() => {
  clearInterval(trickle)
  clearTimeout(fadeTimer)
})
</script>

<style scoped>
.top-progress {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 10000;
  height: 3px;
  pointer-events: none;
  opacity: 0;
  transition: opacity 0.25s ease;
}

.top-progress--visible {
  opacity: 1;
}

.top-progress__bar {
  height: 100%;
  background: rgb(var(--v-theme-primary));
  box-shadow:
    0 0 8px rgba(var(--v-theme-primary), 0.7),
    0 0 2px rgba(var(--v-theme-primary), 0.9);
  border-radius: 0 2px 2px 0;
  transform-origin: left center;
  transition: transform 0.2s ease-out;
}

@media (prefers-reduced-motion: reduce) {
  .top-progress__bar {
    transition: none;
  }
}
</style>
