import type { ILieu } from '@/interfaces/ILieu'
import { createLieu } from '@/services/lieuxService'
import useToast from '../utils/useToast'
import { ref } from 'vue'

export const useAddLieu = () => {
  const toast = useToast()
  const isLoading = ref(false)

  const addLieu = async (data: Omit<ILieu, 'id' | 'nomNormalise'>, mainPic?: File | null, additionalPics?: File[]): Promise<ILieu> => {
    isLoading.value = true
    try {
      const result = await createLieu(data, mainPic, additionalPics)
      toast.displaySuccess({ message: 'Informations du lieu ajoutées avec succès !', hideCloseButton: true })
      return result
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err)
      toast.displayError({ message: `Erreur lors de l'ajout : ${errorMessage}` })
      throw err
    } finally {
      isLoading.value = false
    }
  }

  return { addLieu, isLoading }
}
