import type { ILieu } from '@/interfaces/ILieu'
import { modifyLieu } from '@/services/lieuxService'
import useToast from '../utils/useToast'
import { ref } from 'vue'

export const useModifyLieu = () => {
  const toast = useToast()
  const isLoading = ref(false)

  const updateLieu = async (id: number, data: Omit<ILieu, 'id' | 'nomNormalise'>, newMainPic?: File | null, newAdditionalPics?: File[]): Promise<ILieu> => {
    isLoading.value = true
    try {
      const result = await modifyLieu(id, data, newMainPic, newAdditionalPics)
      toast.displaySuccess({ message: 'Informations du lieu modifiées avec succès !', hideCloseButton: true })
      return result
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err)
      toast.displayError({ message: `Erreur lors de la modification : ${errorMessage}` })
      throw err
    } finally {
      isLoading.value = false
    }
  }

  return { updateLieu, isLoading }
}
