import { computed, onBeforeUnmount } from 'vue'

// Sélection d'une carte d'album (VoyageCard.vue, LibraryAlbumCard.vue) : sur mobile, un appui long
// (sans bouger le doigt) démarre la sélection. Le clic qui suit le relâchement est avalé ; ensuite,
// tant que la sélection est active, un clic sur la carte la (dé)sélectionne au lieu d'ouvrir l'album
// (phase de capture : devance les clics internes). À poser avec v-bind sur la racine de la carte.
const LONG_PRESS_MS = 500
const LONG_PRESS_MOVE_TOLERANCE = 10

interface IOptions {
  enabled: () => boolean
  selectionMode: () => boolean
  // Élément de la carte qui gère son propre clic (case à cocher).
  ignoreSelector?: string
  onLongPress: () => void
  onToggle: () => void
}

export const useLongPressSelect = (options: IOptions) => {
  let pressTimer: ReturnType<typeof setTimeout> | undefined
  let pressOrigin: { x: number; y: number } | null = null
  let swallowClick = false
  let lastPointerWasTouch = false

  const cancelPress = () => {
    clearTimeout(pressTimer)
    pressOrigin = null
  }
  onBeforeUnmount(cancelPress)

  return computed(() => {
    if (!options.enabled()) return {}
    return {
      onPointerdown: (e: PointerEvent) => {
        lastPointerWasTouch = e.pointerType === 'touch'
        if (!lastPointerWasTouch || options.selectionMode()) return
        pressOrigin = { x: e.clientX, y: e.clientY }
        pressTimer = setTimeout(() => {
          pressOrigin = null
          swallowClick = true
          navigator.vibrate?.(10)
          options.onLongPress()
        }, LONG_PRESS_MS)
      },
      onPointermove: (e: PointerEvent) => {
        if (!pressOrigin) return
        if (Math.hypot(e.clientX - pressOrigin.x, e.clientY - pressOrigin.y) > LONG_PRESS_MOVE_TOLERANCE) cancelPress()
      },
      onPointerup: () => {
        cancelPress()
        // Le clic synthétique suit de près le relâchement ; si aucun ne vient, on ne garde pas le drapeau.
        if (swallowClick) setTimeout(() => (swallowClick = false), 350)
      },
      onPointercancel: cancelPress,
      // Pas de menu contextuel du navigateur (image, lien) après un appui long au doigt.
      onContextmenu: (e: Event) => {
        if (lastPointerWasTouch) e.preventDefault()
      },
      onClickCapture: (e: MouseEvent) => {
        if (options.ignoreSelector && (e.target as HTMLElement).closest(options.ignoreSelector)) return
        if (swallowClick) {
          swallowClick = false
        } else if (options.selectionMode()) {
          options.onToggle()
        } else {
          return
        }
        e.stopPropagation()
        e.preventDefault()
      }
    }
  })
}
