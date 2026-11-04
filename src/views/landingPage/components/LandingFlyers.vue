<template>
  <!-- Objets volants des animations de /bienvenue (cf. useLandingFlyers). -->
  <span
    v-for="flyer in flyers"
    :key="flyer.id"
    class="landing-flyer"
    :class="{ 'landing-flyer--round': flyer.round, 'landing-flyer--icon': !flyer.src }"
    :style="{
      left: `${flyer.x}px`,
      top: `${flyer.y}px`,
      width: `${flyer.w}px`,
      height: `${flyer.h}px`,
      transform: `translate(${flyer.dx}px, ${flyer.dy}px) scale(${flyer.scale})`,
      transitionDuration: flyer.moving ? `${flyer.duration}ms` : '0ms',
      '--color': flyer.color
    }"
  >
    <img v-if="flyer.src" :src="flyer.src" alt="" />
    <v-icon v-else-if="flyer.icon" :icon="flyer.icon" :style="{ fontSize: `${flyer.w * 0.55}px` }" />
  </span>
</template>

<script setup lang="ts">
import type { ILandingFlyer } from './landingAnim'

defineProps<{ flyers: ILandingFlyer[] }>()
</script>

<style scoped>
.landing-flyer {
  position: absolute;
  z-index: 20;
  display: grid;
  place-items: center;
  overflow: hidden;
  border-radius: 1.2cqw;
  background: rgb(var(--v-theme-pmWhite));
  box-shadow: var(--pm-shadow-cqw);
  transition-property: transform;
  transition-timing-function: cubic-bezier(0.55, 0, 0.35, 1);
  pointer-events: none;
}

.landing-flyer--round {
  border-radius: 50%;
}

.landing-flyer img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.landing-flyer--icon {
  color: var(--color);
}

.landing-flyer--icon .v-icon {
  width: 1em;
  height: 1em;
}
</style>
