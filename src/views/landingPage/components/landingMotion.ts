import type { Directive } from 'vue'

// Effets de défilement de /bienvenue : apparition des blocs et léger effet de profondeur. Coupés
// quand le système demande moins d'animations. La page défile dans #main (cf. AppLayoutDefault),
// pas dans la fenêtre.

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
const scrollRoot = () => document.getElementById('main')

// --- Apparition : `v-reveal` (ou `v-reveal="120"` pour un délai en ms) — fondu + légère montée la
// première fois que l'élément entre à l'écran. Styles : `.landing-reveal` dans LandingPage.vue. ---
const revealObservers = new WeakMap<HTMLElement, IntersectionObserver>()

export const vReveal: Directive<HTMLElement, number | undefined> = {
  mounted(el, { value }) {
    if (reducedMotion()) return
    el.classList.add('landing-reveal')
    if (value) el.style.setProperty('--reveal-delay', `${value}ms`)
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return
        el.classList.add('landing-reveal--in')
        observer.disconnect()
      },
      { root: scrollRoot(), rootMargin: '0px 0px -8% 0px' }
    )
    observer.observe(el)
    revealObservers.set(el, observer)
  },
  unmounted(el) {
    revealObservers.get(el)?.disconnect()
    revealObservers.delete(el)
  }
}

// --- Profondeur : `v-parallax="0.15"` — l'élément glisse moins vite (valeur positive) ou plus vite
// (négative) que la page, par rapport au milieu de l'écran. `v-parallax:fade` (couverture, en haut de
// page) : décalage compté depuis la position de départ, et l'élément s'estompe en remontant.
// Agit sur la propriété CSS `translate` (pas `transform`, laissé libre aux styles de l'élément). ---
interface IParallaxItem {
  speed: number
  fade: boolean
  y: number
  // Distance au milieu de l'écran au chargement (mode `fade`).
  start: number
}

const parallaxItems = new Map<HTMLElement, IParallaxItem>()
let frame = 0

const updateParallax = () => {
  frame = 0
  const viewportCenter = window.innerHeight / 2
  parallaxItems.forEach((item, el) => {
    const rect = el.getBoundingClientRect()
    // Position sans le décalage déjà appliqué, sinon l'effet se nourrit de lui-même.
    const center = rect.top - item.y + rect.height / 2
    const distance = center - viewportCenter - (item.fade ? item.start : 0)
    item.y = Math.round(-distance * item.speed * 10) / 10
    el.style.translate = `0 ${item.y}px`
    if (item.fade) el.style.opacity = String(Math.max(0, Math.min(1, 1 + distance / (window.innerHeight * 0.6))))
  })
}

const onScroll = () => {
  if (!frame) frame = requestAnimationFrame(updateParallax)
}

const listen = (on: boolean) => {
  const root = scrollRoot()
  const targets: EventTarget[] = root ? [window, root] : [window]
  targets.forEach((target) => {
    if (on) target.addEventListener('scroll', onScroll, { passive: true })
    else target.removeEventListener('scroll', onScroll)
  })
  if (on) window.addEventListener('resize', onScroll)
  else window.removeEventListener('resize', onScroll)
}

export const vParallax: Directive<HTMLElement, number> = {
  mounted(el, { value, arg }) {
    if (reducedMotion()) return
    if (!parallaxItems.size) listen(true)
    const rect = el.getBoundingClientRect()
    const start = rect.top + rect.height / 2 - window.innerHeight / 2
    parallaxItems.set(el, { speed: value, fade: arg === 'fade', y: 0, start })
    onScroll()
  },
  unmounted(el) {
    if (!parallaxItems.delete(el)) return
    if (!parallaxItems.size) {
      listen(false)
      cancelAnimationFrame(frame)
      frame = 0
    }
  }
}
