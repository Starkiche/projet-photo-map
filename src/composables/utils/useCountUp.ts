import { onBeforeUnmount, ref, watch, type Ref } from 'vue'

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

// Nombre qui « monte » jusqu'à sa valeur (compteurs du profil : abonnés, pays, villes…). Au premier
// affichage, part de 0 ; ensuite, part de la valeur affichée (un abonné de plus : 41 → 42).
// Mouvement réduit demandé par le système : la valeur s'affiche directement.
export function useCountUp(target: Ref<number>, duration = 900) {
  const display = ref(0)
  let frame = 0

  const run = (to: number) => {
    cancelAnimationFrame(frame)
    const from = display.value
    if (prefersReducedMotion() || from === to) {
      display.value = to
      return
    }
    const start = performance.now()
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / duration)
      // Démarre vite, ralentit en arrivant.
      const eased = 1 - Math.pow(1 - t, 3)
      display.value = Math.round(from + (to - from) * eased)
      if (t < 1) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
  }

  watch(target, run, { immediate: true })
  onBeforeUnmount(() => cancelAnimationFrame(frame))

  return display
}
