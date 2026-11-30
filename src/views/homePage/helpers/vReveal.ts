import type { Directive } from 'vue'

// `v-reveal` : la section apparaît en glissant un peu vers le haut quand elle entre à l'écran (profil
// d'un autre : passeport, rubriques, dernier album). Une seule fois par section. Déjà visible au
// chargement : apparaît tout de suite. Mouvement réduit demandé par le système, ou navigateur sans
// IntersectionObserver : affichée telle quelle.
// Styles : `.reveal` / `.reveal--in`, dans le bloc de styles non limité de HomePage.vue.

const observers = new WeakMap<HTMLElement, IntersectionObserver>()

export const vReveal: Directive<HTMLElement> = {
  mounted(el) {
    if (typeof IntersectionObserver === 'undefined' || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    el.classList.add('reveal')
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return
        el.classList.add('reveal--in')
        observer.disconnect()
        observers.delete(el)
      },
      { rootMargin: '0px 0px -8% 0px' }
    )
    observer.observe(el)
    observers.set(el, observer)
  },
  unmounted(el) {
    observers.get(el)?.disconnect()
    observers.delete(el)
  }
}
