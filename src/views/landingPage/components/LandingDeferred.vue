<template>
  <!-- Bloc de /bienvenue créé seulement quand le défilement s'en approche (les animations du bas de
       page coûtaient cher à l'ouverture). En attendant, un emplacement vide de même hauteur. -->
  <slot v-if="shown" />
  <div v-else ref="placeholderRef" class="landing-deferred" :style="placeholderStyle" aria-hidden="true" />
</template>

<script setup lang="ts">
import { computed, inject, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { landingShowAllKey } from './landingDeferred'

const props = withDefaults(
  defineProps<{
    // Hauteur réservée en px, sur mobile puis au-delà (approchée : le bloc prend sa vraie hauteur
    // avant d'arriver à l'écran).
    height: [number, number]
    // Distance à l'écran, en px, à partir de laquelle le bloc est créé.
    margin?: number
  }>(),
  { margin: 800 }
)

const showAll = inject(landingShowAllKey, ref(false))
const shown = ref(showAll.value)
const placeholderRef = ref<HTMLElement>()
const placeholderStyle = computed(() => ({
  '--deferred-height-mobile': `${props.height[0]}px`,
  '--deferred-height': `${props.height[1]}px`
}))

let observer: IntersectionObserver | null = null
const show = () => {
  shown.value = true
  observer?.disconnect()
  observer = null
}
watch(showAll, (all) => all && show())

onMounted(() => {
  if (shown.value || !placeholderRef.value) return
  // La page défile dans #main : la marge ne compte que si c'est lui la zone observée.
  observer = new IntersectionObserver((entries) => entries.some((entry) => entry.isIntersecting) && show(), {
    root: document.getElementById('main'),
    rootMargin: `${props.margin}px 0px`
  })
  observer.observe(placeholderRef.value)
})
onBeforeUnmount(() => observer?.disconnect())
</script>

<style scoped>
.landing-deferred {
  width: 100%;
  height: var(--deferred-height);
}

@media (max-width: 559px) {
  .landing-deferred {
    height: var(--deferred-height-mobile);
  }
}
</style>
