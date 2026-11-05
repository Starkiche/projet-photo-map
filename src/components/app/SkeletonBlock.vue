<template>
  <!-- Bloc « squelette » : forme grise avec un reflet qui défile, posée à la place d'un contenu en
       cours de chargement (profil, bibliothèque, album, fil d'actualité). Suit le thème clair/sombre. -->
  <span class="skeleton-block" :style="style" aria-hidden="true" />
</template>

<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(
  defineProps<{
    width?: string
    height?: string
    radius?: string
    aspectRatio?: string
  }>(),
  { width: '100%', height: undefined, radius: '10px', aspectRatio: undefined }
)

const style = computed(() => ({
  width: props.width,
  height: props.height ?? (props.aspectRatio ? undefined : '14px'),
  aspectRatio: props.aspectRatio,
  borderRadius: props.radius
}))
</script>

<style scoped>
.skeleton-block {
  display: block;
  position: relative;
  overflow: hidden;
  flex-shrink: 0;
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
}

.skeleton-block::after {
  content: '';
  position: absolute;
  inset: 0;
  transform: translateX(-100%);
  background: linear-gradient(90deg, transparent, rgba(var(--v-theme-surface), var(--pm-alpha-60)), transparent);
  animation: skeleton-shimmer 1.4s ease-in-out infinite;
}

@keyframes skeleton-shimmer {
  to {
    transform: translateX(100%);
  }
}

@media (prefers-reduced-motion: reduce) {
  .skeleton-block::after {
    animation: none;
  }
}
</style>
