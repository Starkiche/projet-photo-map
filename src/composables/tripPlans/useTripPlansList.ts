import { tripPlansService } from '@/services/tripPlansService'
import type { ITripPlanSummary } from '@/views/tripPlansPage/interfaces/ITripPlan'
import { ref } from 'vue'
import useToast from '../utils/useToast'

export const useTripPlansList = () => {
  const toast = useToast()
  const isLoading = ref(false)
  const plans = ref<ITripPlanSummary[]>([])

  const load = async () => {
    isLoading.value = true
    try {
      plans.value = await tripPlansService.browse()
    } catch (err) {
      toast.displayError({ message: `Erreur lors du chargement des plans: ${err instanceof Error ? err.message : String(err)}` })
    } finally {
      isLoading.value = false
    }
  }

  const create = async (data: { title?: string; destination?: string; startDate?: string; endDate?: string; latitude?: number; longitude?: number }) => {
    try {
      return await tripPlansService.create(data)
    } catch (err) {
      toast.displayError({ message: `Erreur lors de la création du plan: ${err instanceof Error ? err.message : String(err)}` })
      return null
    }
  }

  const duplicate = async (id: number) => {
    try {
      return await tripPlansService.duplicate(id)
    } catch (err) {
      toast.displayError({ message: `Erreur lors de la duplication du plan: ${err instanceof Error ? err.message : String(err)}` })
      return null
    }
  }

  return { isLoading, plans, load, create, duplicate }
}
