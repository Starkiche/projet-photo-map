<template>
  <!-- Chiffre qui défile de `from` jusqu'à `to` la première fois qu'il apparaît à l'écran (valeur
       finale tout de suite si le système demande moins d'animations). -->
  <span ref="rootRef" class="count-up">{{ shown.toLocaleString('fr-FR') }}</span>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'

const props = withDefaults(defineProps<{ to: number; from?: number; duration?: number }>(), {
  from: 0,
  duration: 1600
})

const rootRef = ref<HTMLElement>()
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
const shown = ref(reduced ? props.to : props.from)
let observer: IntersectionObserver | null = null
let frame = 0
// Animation déjà jouée (ou coupée) : un nouveau `to` s'affiche directement.
let played = reduced

const play = () => {
  const startedAt = performance.now()
  const step = (now: number) => {
    const t = Math.min(1, (now - startedAt) / props.duration)
    // Démarre vite, ralentit à l'arrivée.
    const eased = 1 - Math.pow(1 - t, 3)
    shown.value = Math.round(props.from + (props.to - props.from) * eased)
    if (t < 1) frame = requestAnimationFrame(step)
  }
  frame = requestAnimationFrame(step)
}

onMounted(() => {
  if (reduced || !rootRef.value) return
  observer = new IntersectionObserver(
    ([entry]) => {
      if (!entry?.isIntersecting) return
      observer?.disconnect()
      played = true
      play()
    },
    { threshold: 1 }
  )
  observer.observe(rootRef.value)
})

// Valeur changée après coup (données rechargées) : affichée telle quelle, sans rejouer.
watch(
  () => props.to,
  (to) => {
    if (played) shown.value = to
  }
)

onBeforeUnmount(() => {
  observer?.disconnect()
  cancelAnimationFrame(frame)
})
</script>

<style scoped>
/* Chiffres de même largeur : le nombre ne « danse » pas pendant qu'il défile. */
.count-up {
  font-variant-numeric: tabular-nums;
}
</style>
