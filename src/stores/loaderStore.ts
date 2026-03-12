import { defineStore } from 'pinia'
import { ref } from 'vue'

const LOADER_MAX_DURATION_MS = 5000

export const useLoaderStore = defineStore('loader', () => {
  const isLoading = ref(false)
  let safetyTimeout: ReturnType<typeof setTimeout> | null = null

  const show = () => {
    isLoading.value = true
    if (safetyTimeout) {
      clearTimeout(safetyTimeout)
    }
    safetyTimeout = setTimeout(() => {
      isLoading.value = false
      safetyTimeout = null
    }, LOADER_MAX_DURATION_MS)
  }

  const hide = () => {
    if (safetyTimeout) {
      clearTimeout(safetyTimeout)
      safetyTimeout = null
    }
    isLoading.value = false
  }

  return { isLoading, show, hide }
})
