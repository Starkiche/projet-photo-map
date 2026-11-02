import { nextTick, onBeforeUnmount, onMounted, ref, type Ref } from 'vue'

// Outils communs aux animations des blocs de /bienvenue pilotées en JS (séquence d'étapes +
// transitions CSS) : boucle en pause hors de l'écran, objets « volants » d'un élément à un autre.

// Photos des animations : les miniatures du globe (vraies photos de voyage, 128 px).
const thumbFiles = import.meta.glob<string>('@/assets/images/globe_animation_thumbs/*.jpg', {
  eager: true,
  import: 'default'
})
export const landingThumbs = Object.keys(thumbFiles)
  .sort()
  .map((path) => thumbFiles[path]!)
export const landingThumb = (i: number) => landingThumbs[i % Math.max(1, landingThumbs.length)]

export const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

// Boucle : `loop(alive)` joue un tour complet et vérifie `alive()` après chaque attente (la boucle
// s'arrête dès que le bloc sort de l'écran). Mouvement réduit : pas de boucle, `showStatic()`
// affiche l'état final.
export const useLandingLoop = (
  rootRef: Ref<HTMLElement | undefined>,
  options: { loop: (alive: () => boolean) => Promise<void>; showStatic: () => void; reset: () => void }
) => {
  const isStatic = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  let running = false
  let runId = 0

  const run = async () => {
    const id = ++runId
    const alive = () => running && id === runId
    while (alive()) await options.loop(alive)
  }
  const start = () => {
    if (running || isStatic) return
    running = true
    run()
  }
  const stop = () => {
    running = false
  }
  // Mise en page changée (passage ordinateur ↔ téléphone) : on repart de zéro.
  const restart = () => {
    if (isStatic) return options.showStatic()
    options.reset()
    if (!running) return
    stop()
    start()
  }

  let observer: IntersectionObserver | null = null
  onMounted(() => {
    if (isStatic) options.showStatic()
    else options.reset()
    observer = new IntersectionObserver(([entry]) => (entry?.isIntersecting ? start() : stop()), { threshold: 0.2 })
    if (rootRef.value) observer.observe(rootRef.value)
  })
  onBeforeUnmount(() => {
    stop()
    observer?.disconnect()
  })

  return { isStatic, restart }
}

// --- Objets volants : copie d'un élément (photo ou pastille) posée par-dessus l'animation, qui
// glisse jusqu'à la position et la taille d'un autre élément (mesurées à l'écran, donc justes quelle
// que soit la mise en page). ---
export interface ILandingFlyer {
  id: number
  src?: string
  icon?: string
  color?: string
  round?: boolean
  x: number
  y: number
  w: number
  h: number
  dx: number
  dy: number
  scale: number
  moving: boolean
  duration: number
}

export const useLandingFlyers = (rootRef: Ref<HTMLElement | undefined>) => {
  const flyers = ref<ILandingFlyer[]>([])
  let nextId = 0

  const rectOf = (el: Element) => {
    const rect = el.getBoundingClientRect()
    const root = rootRef.value!.getBoundingClientRect()
    return { x: rect.left - root.left, y: rect.top - root.top, w: rect.width, h: rect.height }
  }

  const fly = async (
    from: Element | null | undefined,
    to: Element | null | undefined,
    content: { src?: string; icon?: string; color?: string; round?: boolean },
    duration = 700
  ) => {
    if (!from || !to || !rootRef.value) return
    const a = rectOf(from)
    const b = rectOf(to)
    const id = ++nextId
    flyers.value.push({ id, ...content, ...a, dx: 0, dy: 0, scale: 1, moving: false, duration })
    await nextTick()
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    const flyer = flyers.value.find((item) => item.id === id)
    if (flyer) {
      flyer.dx = b.x + b.w / 2 - (a.x + a.w / 2)
      flyer.dy = b.y + b.h / 2 - (a.y + a.h / 2)
      flyer.scale = a.w ? b.w / a.w : 1
      flyer.moving = true
    }
    await wait(duration)
    flyers.value = flyers.value.filter((item) => item.id !== id)
  }

  const clear = () => {
    flyers.value = []
  }

  return { flyers, fly, clear }
}
