<template>
  <!-- Images d'une section sur mobile (au-dessus de son texte). Plusieurs images : carrousel qu'on
       fait glisser (une image à la fois, aimantée), avec des points pour savoir où on en est. -->
  <LandingSectionMedia
    v-if="slides.length === 1"
    :icon="icon"
    :label="label"
    :image="slides[0]!.mobileImage ?? slides[0]!.image"
    :phone="!!slides[0]!.mobileImage"
  />
  <div v-else class="section-slides">
    <div ref="trackRef" class="section-slides__track" @scroll.passive="onScroll">
      <div v-for="(slide, i) in slides" :key="i" class="section-slides__slide">
        <LandingSectionMedia
          :icon="icon"
          :label="label"
          :image="slide.mobileImage ?? slide.image"
          :phone="!!slide.mobileImage"
        />
      </div>
    </div>
    <div class="section-slides__dots">
      <button
        v-for="(_, i) in slides"
        :key="i"
        type="button"
        class="section-slides__dot"
        :class="{ 'section-slides__dot--active': current === i }"
        :aria-label="`Image ${i + 1} sur ${slides.length}`"
        @click="goTo(i)"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import type { LandingSectionSlide } from '../landingFeatures'
import LandingSectionMedia from './LandingSectionMedia.vue'

defineProps<{ slides: LandingSectionSlide[]; icon: string; label: string }>()

const trackRef = ref<HTMLElement>()
const current = ref(0)

const onScroll = () => {
  const track = trackRef.value
  if (track) current.value = Math.round(track.scrollLeft / track.clientWidth)
}

const goTo = (i: number) => {
  const track = trackRef.value
  track?.scrollTo({ left: i * track.clientWidth, behavior: 'smooth' })
}
</script>

<style scoped>
.section-slides__track {
  display: flex;
  overflow-x: auto;
  scroll-snap-type: x mandatory;
  scrollbar-width: none;
  /* Place pour l'ombre des images, sinon rognée par le défilement. */
  padding: 12px 0 64px;
  margin: -12px 0 -64px;
}

.section-slides__track::-webkit-scrollbar {
  display: none;
}

.section-slides__slide {
  flex: 0 0 100%;
  display: flex;
  justify-content: center;
  scroll-snap-align: center;
}

/* Au-dessus de la marge basse du carrousel, qui les recouvre. */
.section-slides__dots {
  position: relative;
  z-index: 1;
  display: flex;
  justify-content: center;
  gap: 6px;
  margin-top: 14px;
}

.section-slides__dot {
  width: 8px;
  height: 8px;
  padding: 0;
  border: none;
  border-radius: var(--pm-radius-pill);
  background: currentColor;
  opacity: var(--pm-alpha-35);
  cursor: pointer;
  transition:
    width 0.25s ease,
    opacity 0.25s ease;
}

.section-slides__dot--active {
  width: 22px;
  opacity: var(--pm-alpha-90);
}
</style>
