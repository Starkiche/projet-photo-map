import { ref } from 'vue'

export function usePhotoGrid(defaultColumns = 3) {
  const mobileColumns = ref(defaultColumns)
  let pinchStartDistance = 0

  function getPinchDistance(touches: TouchList): number {
    const t0 = touches[0]
    const t1 = touches[1]
    if (!t0 || !t1) return 0
    const dx = t0.clientX - t1.clientX
    const dy = t0.clientY - t1.clientY
    return Math.sqrt(dx * dx + dy * dy)
  }

  function onGridTouchStart(e: TouchEvent) {
    if (e.touches.length === 2) {
      pinchStartDistance = getPinchDistance(e.touches)
    }
  }

  function onGridTouchMove(e: TouchEvent) {
    if (e.touches.length !== 2 || pinchStartDistance === 0) return
    const current = getPinchDistance(e.touches)
    const ratio = current / pinchStartDistance
    if (ratio > 1.4 && mobileColumns.value > 1) {
      mobileColumns.value--
      pinchStartDistance = current
    } else if (ratio < 0.7 && mobileColumns.value < 3) {
      mobileColumns.value++
      pinchStartDistance = current
    }
  }

  return { mobileColumns, onGridTouchStart, onGridTouchMove }
}
