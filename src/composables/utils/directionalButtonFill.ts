import { PALETTE } from '@/assets/styles/palette'
// Boutons à bordure (variant « outlined ») sur ordinateur : au survol, le bouton se remplit de sa
// couleur à partir du point exact où le curseur entre (un cercle qui grandit depuis ce point), et se
// vide vers le point où il sort — inspiré de gsap.com. Un seul écouteur pour toute l'application
// (délégation), styles dans assets/styles/scss/components/vBtn.scss (`.btn-fill--in`).
//
// Couleur du remplissage : celle du bouton (sa bordure) ; texte passé en blanc ou en foncé selon ce
// qui reste lisible dessus.

const SELECTOR = '.v-btn--variant-outlined:not(.v-btn--disabled)'

// « rgb(68, 89, 58) » → texte blanc ou foncé selon la luminosité de la couleur.
const readableTextOn = (color: string): string => {
  const [r = 0, g = 0, b = 0] = (color.match(/\d+(\.\d+)?/g) ?? []).map(Number)
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255
  return luminance > 0.6 ? PALETTE.pmForestDeep : PALETTE.pmWhite
}

// Point d'entrée / de sortie du curseur, et rayon qui couvre tout le bouton depuis ce point.
const placeFill = (button: HTMLElement, event: PointerEvent) => {
  const box = button.getBoundingClientRect()
  const x = Math.min(Math.max(event.clientX - box.left, 0), box.width)
  const y = Math.min(Math.max(event.clientY - box.top, 0), box.height)
  const radius = Math.hypot(Math.max(x, box.width - x), Math.max(y, box.height - y))
  button.style.setProperty('--fill-x', `${x}px`)
  button.style.setProperty('--fill-y', `${y}px`)
  button.style.setProperty('--fill-r', `${Math.ceil(radius) + 2}px`)
}

const buttonOf = (target: EventTarget | null): HTMLElement | null =>
  target instanceof Element ? (target.closest(SELECTOR) as HTMLElement | null) : null

export const installDirectionalButtonFill = (): void => {
  if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

  document.addEventListener('pointerover', (event) => {
    const button = buttonOf(event.target)
    // Passage d'un élément à l'autre à l'intérieur du même bouton : rien à faire.
    if (!button || (event.relatedTarget instanceof Node && button.contains(event.relatedTarget))) return
    // Couleur du bouton au repos (avant que le survol ne change celle du texte).
    if (!button.classList.contains('btn-fill--in')) {
      const color = getComputedStyle(button).color
      button.style.setProperty('--fill-color', color)
      button.style.setProperty('--fill-text', readableTextOn(color))
    }
    // Cercle replacé instantanément (rayon 0, sans transition) au point d'entrée — sinon il glisserait
    // depuis le point de sortie précédent —, puis agrandi à l'image suivante.
    if (!button.classList.contains('btn-fill--in')) {
      button.classList.add('btn-fill--placing')
      placeFill(button, event)
      void getComputedStyle(button, '::before').clipPath
      button.classList.remove('btn-fill--placing')
    } else {
      placeFill(button, event)
    }
    requestAnimationFrame(() => button.classList.add('btn-fill--in'))
  })

  document.addEventListener('pointerout', (event) => {
    const button = buttonOf(event.target)
    if (!button || (event.relatedTarget instanceof Node && button.contains(event.relatedTarget))) return
    placeFill(button, event)
    button.classList.remove('btn-fill--in')
  })
}
