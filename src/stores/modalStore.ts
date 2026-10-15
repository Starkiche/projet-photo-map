import { defineStore } from 'pinia'
import { markRaw, ref, type Component } from 'vue'

interface IModalState {
  // Identifiant stable de chaque modale ouverte : sert de clé de rendu (AppLayoutModal.vue), pour
  // qu'une modale recouverte puis redevenue visible soit la MÊME instance (état conservé).
  id?: number
  isOpen?: boolean
  component: Component | null
  componentProps?: Record<string, unknown>
}

export const useModalStore = defineStore('modal', () => {
  const defaultState: IModalState = {
    isOpen: false,
    component: null,
    componentProps: {}
  }

  let nextId = 1
  const state = ref<IModalState>({ ...defaultState })
  // Modale(s) recouverte(s) par la modale actuellement ouverte quand elle a été ouverte avec
  // `stacked: true` (ex : modifier une photo depuis le visualiseur photo, pop-up "qui a liké") :
  // elles restent montées dessous (AppLayoutModal.vue), et `close()` revient sur la précédente
  // plutôt que de tout fermer — avec son état intact (ex : la photo affichée dans le visualiseur).
  const stack = ref<IModalState[]>([])

  const open = (newState: IModalState, options?: { stacked?: boolean }) => {
    if (!newState.component) return
    if (options?.stacked && state.value.component) {
      stack.value.push(state.value)
    } else {
      stack.value = []
    }
    state.value = { id: nextId++, component: markRaw(newState.component), componentProps: newState.componentProps, isOpen: true }
  }

  const close = () => {
    const previous = stack.value.pop()
    state.value = previous ?? { ...defaultState }
  }

  return {
    state,
    stack,
    open,
    close
  }
})

export default useModalStore
