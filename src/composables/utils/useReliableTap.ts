// Toucher fiable pour les boutons de la barre de navigation mobile. Sur Android (Chrome, Samsung
// Internet), un toucher qui arrête un défilement encore en cours (élan après un glissement, parfois
// imperceptible) est « avalé » : le bouton grisait mais le clic n'était jamais envoyé, il fallait
// toucher deux fois. L'action part donc dès que le doigt se lève (touchend), sans attendre ce clic ;
// `preventDefault` empêche ensuite le clic normal de la relancer. Souris et clavier passent toujours
// par `click`.

const MAX_MOVE_PX = 10
const MAX_DURATION_MS = 600

export const useReliableTap = () => {
  let start: { x: number; y: number; time: number } | null = null

  return (action: () => void) => ({
    onTouchstart: (event: TouchEvent) => {
      const touch = event.touches[0]
      start = event.touches.length === 1 && touch ? { x: touch.clientX, y: touch.clientY, time: Date.now() } : null
    },
    onTouchend: (event: TouchEvent) => {
      const touch = event.changedTouches[0]
      const began = start
      start = null
      if (!began || !touch || event.touches.length) return
      const moved = Math.hypot(touch.clientX - began.x, touch.clientY - began.y)
      if (moved > MAX_MOVE_PX || Date.now() - began.time > MAX_DURATION_MS) return
      event.preventDefault()
      action()
    },
    onTouchcancel: () => {
      start = null
    },
    onClick: action
  })
}
