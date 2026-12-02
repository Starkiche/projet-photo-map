import { onBeforeUnmount, ref, watch, type Ref } from 'vue'

// Sélection au doigt dans une grille de photos (mobile), comme la galerie du téléphone : un appui
// long coche la photo (ou la décoche si elle l'était) et passe en mode sélection ; sans lever le
// doigt, glisser applique la même chose à toutes les photos entre la première et celle sous le
// doigt. Revenir en arrière rend aux photos quittées leur état d'avant. Le doigt près du haut ou du
// bas de la zone qui défile : la page défile toute seule.
// Les cases portent data-select-index (leur indice dans la liste) ; les écouteurs sont posés sur la
// grille (touchmove non passif : pendant le glissé, la page ne défile pas sous le doigt).
const LONG_PRESS_MS = 450
const MOVE_TOLERANCE = 10
// Bande (px) en haut et en bas de la zone qui défile où le défilement automatique se déclenche.
const EDGE_ZONE = 80
const MAX_SCROLL_STEP = 18
// Le clic qui suit le relâchement d'un appui long ne doit ni ouvrir ni recocher la photo.
const SWALLOW_CLICK_MS = 350

interface IOptions {
  grid: Ref<HTMLElement | undefined>
  scroller: () => HTMLElement | null
  enabled: () => boolean
  // Clé de sélection de la photo n° index, ou undefined si elle ne peut pas être sélectionnée.
  keyAt: (index: number) => number | undefined
  getSelected: () => Set<number>
  setSelected: (next: Set<number>) => void
  // Appui long reconnu : passer en mode sélection.
  onStart: () => void
  // Doigt levé (plus rien de coché : à la page de quitter le mode).
  onEnd: () => void
}

export const useTouchDragSelect = (options: IOptions) => {
  // Photo où l'appui long a commencé, pendant le glissé (grille virtualisée : à garder affichée,
  // c'est elle qui reçoit les événements du doigt).
  const anchorIndex = ref<number | null>(null)
  let pressTimer: ReturnType<typeof setTimeout> | undefined
  let pressOrigin: { x: number; y: number } | null = null
  let finger = { x: 0, y: 0 }
  let base = new Set<number>()
  let adding = true
  let lastIndex = -1
  let frame = 0
  let swallowClick = false
  let swallowTimer: ReturnType<typeof setTimeout> | undefined

  const indexOf = (target: Element | null): number | null => {
    const cell = target?.closest<HTMLElement>('[data-select-index]')
    if (!cell || !options.grid.value?.contains(cell)) return null
    const index = Number(cell.dataset.selectIndex)
    return Number.isInteger(index) ? index : null
  }
  const indexAt = (x: number, y: number) => indexOf(document.elementFromPoint(x, y))

  const applyRange = (index: number) => {
    if (anchorIndex.value === null || index === lastIndex) return
    lastIndex = index
    const next = new Set(base)
    const from = Math.min(anchorIndex.value, index)
    const to = Math.max(anchorIndex.value, index)
    for (let i = from; i <= to; i++) {
      const key = options.keyAt(i)
      if (key === undefined) continue
      if (adding) next.add(key)
      else next.delete(key)
    }
    options.setSelected(next)
  }

  const autoScroll = () => {
    frame = requestAnimationFrame(autoScroll)
    const scroller = options.scroller()
    if (!scroller) return
    const rect = scroller.getBoundingClientRect()
    const above = rect.top + EDGE_ZONE - finger.y
    const below = finger.y - (rect.bottom - EDGE_ZONE)
    const step =
      above > 0
        ? -MAX_SCROLL_STEP * Math.min(1, above / EDGE_ZONE)
        : below > 0
          ? MAX_SCROLL_STEP * Math.min(1, below / EDGE_ZONE)
          : 0
    if (!step) return
    const before = scroller.scrollTop
    scroller.scrollTop += step
    if (scroller.scrollTop === before) return
    const index = indexAt(finger.x, finger.y)
    if (index !== null) applyRange(index)
  }

  const cancelPress = () => {
    clearTimeout(pressTimer)
    pressOrigin = null
  }

  const endDrag = () => {
    cancelAnimationFrame(frame)
    frame = 0
    if (anchorIndex.value === null) return
    anchorIndex.value = null
    options.onEnd()
  }

  const onTouchStart = (e: TouchEvent) => {
    cancelPress()
    if (e.touches.length > 1) {
      endDrag()
      return
    }
    const touch = e.touches[0]
    const index = indexOf(e.target as Element | null)
    if (!touch || index === null || !options.enabled() || options.keyAt(index) === undefined) return
    pressOrigin = { x: touch.clientX, y: touch.clientY }
    finger = { ...pressOrigin }
    pressTimer = setTimeout(() => {
      const key = options.keyAt(index)
      pressOrigin = null
      if (key === undefined) return
      base = new Set(options.getSelected())
      adding = !base.has(key)
      anchorIndex.value = index
      lastIndex = -1
      swallowClick = true
      options.onStart()
      applyRange(index)
      navigator.vibrate?.(15)
      frame = requestAnimationFrame(autoScroll)
    }, LONG_PRESS_MS)
  }

  const onTouchMove = (e: TouchEvent) => {
    const touch = e.touches[0]
    if (!touch) return
    if (pressOrigin) {
      // Le doigt bouge avant la fin de l'appui (défilement, pincement) : pas de sélection.
      if (e.touches.length > 1 || Math.hypot(touch.clientX - pressOrigin.x, touch.clientY - pressOrigin.y) > MOVE_TOLERANCE)
        cancelPress()
      return
    }
    if (anchorIndex.value === null) return
    if (e.cancelable) e.preventDefault()
    finger = { x: touch.clientX, y: touch.clientY }
    const index = indexAt(finger.x, finger.y)
    if (index !== null) applyRange(index)
  }

  const onTouchEnd = () => {
    cancelPress()
    endDrag()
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
    ['touchmove', onTouchMove as EventListener, { passive: false }],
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
    cancelAnimationFrame(frame)
    clearTimeout(swallowTimer)
    for (const [type, fn, opts] of listeners) options.grid.value?.removeEventListener(type, fn, opts)
  })

  return { anchorIndex }
}
