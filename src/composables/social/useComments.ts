import { commentsService, type Comment } from '@/services/commentsService'
import type { LikeTargetType } from '@/services/likesService'
import { ref } from 'vue'
import useToast from '../utils/useToast'

export const useComments = () => {
  const toast = useToast()
  const isLoading = ref(false)

  const list = async (targetType: LikeTargetType, targetId: number): Promise<Comment[]> => {
    isLoading.value = true
    try {
      return await commentsService.list(targetType, targetId)
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err)
      toast.displayError({ message: `Erreur lors du chargement des commentaires: ${errorMessage}` })
      return []
    } finally {
      isLoading.value = false
    }
  }

  const create = async (targetType: LikeTargetType, targetId: number, body: string): Promise<Comment | null> => {
    isLoading.value = true
    try {
      return await commentsService.create(targetType, targetId, body)
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err)
      toast.displayError({ message: `Erreur lors de l'envoi du commentaire: ${errorMessage}` })
      return null
    } finally {
      isLoading.value = false
    }
  }

  const update = async (commentId: number, body: string): Promise<boolean> => {
    isLoading.value = true
    try {
      await commentsService.update(commentId, body)
      return true
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err)
      toast.displayError({ message: `Erreur lors de la modification du commentaire: ${errorMessage}` })
      return false
    } finally {
      isLoading.value = false
    }
  }

  const remove = async (commentId: number): Promise<boolean> => {
    isLoading.value = true
    try {
      await commentsService.remove(commentId)
      return true
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err)
      toast.displayError({ message: `Erreur lors de la suppression du commentaire: ${errorMessage}` })
      return false
    } finally {
      isLoading.value = false
    }
  }

  return { isLoading, list, create, update, remove }
}
