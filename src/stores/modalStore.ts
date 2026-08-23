import { defineStore } from 'pinia'
import { markRaw, ref, type Component } from 'vue'

interface IModalState {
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

  const state = ref<IModalState>({ ...defaultState })
  // Modale(s) recouverte(s) par la modale actuellement ouverte quand elle a été ouverte avec
  // `stacked: true` (ex: le pop-up "qui a liké" ouvert depuis le modal photo) — permet à `close()`
  // de revenir dessus plutôt que de tout fermer, un seul modal étant monté à la fois.
  const stack = ref<IModalState[]>([])

  const open = (newState: IModalState, options?: { stacked?: boolean }) => {
    if (!newState.component) return
    if (options?.stacked && state.value.component) {
      stack.value.push(state.value)
    } else {
      stack.value = []
    }
    state.value = { component: markRaw(newState.component), componentProps: newState.componentProps, isOpen: true }
  }

  const close = () => {
    const previous = stack.value.pop()
    state.value = previous ?? { ...defaultState }
  }

  return {
    state,
    open,
    close
  }
})

export default useModalStore
