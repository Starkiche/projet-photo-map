import { defineStore } from 'pinia'
import { ref } from 'vue'

export const useColdStartStore = defineStore('coldStart', () => {
  const isWakingUp = ref(false)
  let timer: ReturnType<typeof setTimeout> | null = null
  let pendingCount = 0

  function onRequestStart() {
    pendingCount++
    if (!timer) {
      timer = setTimeout(() => {
        isWakingUp.value = true
      }, 4000)
    }
  }

  function onRequestEnd() {
    pendingCount = Math.max(0, pendingCount - 1)
    if (pendingCount === 0) {
      if (timer) {
        clearTimeout(timer)
        timer = null
      }
      isWakingUp.value = false
    }
  }

  return { isWakingUp, onRequestStart, onRequestEnd }
})
