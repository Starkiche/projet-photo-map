import type { Directive } from 'vue'

// v-reveal : ajoute la classe `is-revealed` quand l'élément arrive à l'écran (une seule fois), pour
// une apparition en douceur (styles de l'élément). Tout de suite visible si le navigateur ne sait
// pas observer, ou si le système demande moins d'animations.
let observer: IntersectionObserver | null = null

const reveal = (element: Element) => element.classList.add('is-revealed')

const getObserver = () =>
  (observer ??= new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        reveal(entry.target)
        observer?.unobserve(entry.target)
      }
    },
    { rootMargin: '0px 0px -8% 0px', threshold: 0.05 }
  ))

export const vReveal: Directive<HTMLElement> = {
  mounted(element) {
    if (typeof IntersectionObserver === 'undefined' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      reveal(element)
      return
    }
    getObserver().observe(element)
  },
  unmounted(element) {
    observer?.unobserve(element)
  }
}
