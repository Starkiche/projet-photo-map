import { onBeforeUnmount, watch, type Ref } from 'vue'

// Appui long sur une photo d'une grille (mobile) : passe en mode sélection et coche la photo (ou la
// décoche si elle l'était) ; ensuite, on coche les photos une par une d'un appui simple.
// Les cases portent data-select-index (leur indice dans la liste) ; les écouteurs sont posés sur la grille.
const LONG_PRESS_MS = 450
const MOVE_TOLERANCE = 10
// Le clic qui suit le relâchement d'un appui long ne doit ni ouvrir ni recocher la photo.
const SWALLOW_CLICK_MS = 350

interface IOptions {
  grid: Ref<HTMLElement | undefined>
  enabled: () => boolean
  // La photo n° index peut-elle être sélectionnée ?
  canSelect: (index: number) => boolean
  // Appui long reconnu sur la photo n° index.
  onLongPress: (index: number) => void
}

export const useLongPressSelect = (options: IOptions) => {
  let pressTimer: ReturnType<typeof setTimeout> | undefined
  let pressOrigin: { x: number; y: number } | null = null
  let swallowClick = false
  let swallowTimer: ReturnType<typeof setTimeout> | undefined

  const indexOf = (target: Element | null): number | null => {
    const cell = target?.closest<HTMLElement>('[data-select-index]')
    if (!cell || !options.grid.value?.contains(cell)) return null
    const index = Number(cell.dataset.selectIndex)
    return Number.isInteger(index) ? index : null
  }

  const cancelPress = () => {
    clearTimeout(pressTimer)
    pressOrigin = null
  }

  const onTouchStart = (e: TouchEvent) => {
    cancelPress()
    const touch = e.touches[0]
    const index = indexOf(e.target as Element | null)
    if (e.touches.length > 1 || !touch || index === null || !options.enabled() || !options.canSelect(index)) return
    pressOrigin = { x: touch.clientX, y: touch.clientY }
    pressTimer = setTimeout(() => {
      pressOrigin = null
      swallowClick = true
      options.onLongPress(index)
      navigator.vibrate?.(15)
    }, LONG_PRESS_MS)
  }

  // Le doigt bouge avant la fin de l'appui (défilement, pincement) : pas de sélection.
  const onTouchMove = (e: TouchEvent) => {
    const touch = e.touches[0]
    if (!pressOrigin || !touch) return
    if (e.touches.length > 1 || Math.hypot(touch.clientX - pressOrigin.x, touch.clientY - pressOrigin.y) > MOVE_TOLERANCE)
      cancelPress()
  }

  const onTouchEnd = () => {
    cancelPress()
    if (swallowClick) {
      clearTimeout(swallowTimer)
      swallowTimer = setTimeout(() => (swallowClick = false), SWALLOW_CLICK_MS)
    }
  }

  // Phase de capture : devance les clics des cases et de leurs boutons.
  const onClickCapture = (e: MouseEvent) => {
    if (!swallowClick) return
    swallowClick = false
    e.stopPropagation()
    e.preventDefault()
  }

  const listeners: [string, EventListener, AddEventListenerOptions][] = [
    ['touchstart', onTouchStart as EventListener, { passive: true }],
    ['touchmove', onTouchMove as EventListener, { passive: true }],
    ['touchend', onTouchEnd, { passive: true }],
    ['touchcancel', onTouchEnd, { passive: true }],
    ['click', onClickCapture as EventListener, { capture: true }]
  ]

  // Grille affichée sous condition (v-if) : écouteurs posés / retirés à chaque changement.
  watch(
    options.grid,
    (el, previous) => {
      for (const [type, fn, opts] of listeners) previous?.removeEventListener(type, fn, opts)
      for (const [type, fn, opts] of listeners) el?.addEventListener(type, fn, opts)
    },
    { immediate: true, flush: 'post' }
  )

  onBeforeUnmount(() => {
    cancelPress()
    clearTimeout(swallowTimer)
    for (const [type, fn, opts] of listeners) options.grid.value?.removeEventListener(type, fn, opts)
  })
}
