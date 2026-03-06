import type { ILieu } from '@/interfaces/ILieu'
import { getAllLieux } from '@/services/lieuxService'
import { ref } from 'vue'

export const useGetLieux = () => {
  const lieux = ref<ILieu[]>([])
  const isLoading = ref(false)
  const error = ref<string | null>(null)

  const fetchLieux = async () => {
    isLoading.value = true
    error.value = null
    try {
      lieux.value = await getAllLieux()
    } catch (err) {
      error.value = err instanceof Error ? err.message : String(err)
      console.error('[useGetLieux] Erreur:', error.value)
    } finally {
      isLoading.value = false
    }
  }

  return { lieux, isLoading, error, fetchLieux }
}
