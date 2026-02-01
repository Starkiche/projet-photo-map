import { defineStore } from 'pinia'
import { ref, watch } from 'vue'
import type { LocationQueryRaw } from 'vue-router'

export const useNavigationStore = defineStore('navigation', () => {
  const previousRoute = ref<{ name: string; query: LocationQueryRaw } | null>(null)

  const saved = sessionStorage.getItem('previousRoute')
  if (saved) {
    previousRoute.value = JSON.parse(saved)
  }

  watch(
    previousRoute,
    (val) => {
      if (val) {
        sessionStorage.setItem('previousRoute', JSON.stringify(val))
      } else {
        sessionStorage.removeItem('previousRoute')
      }
    },
    { deep: true }
  )

  return { previousRoute }
})
