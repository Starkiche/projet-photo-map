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

  const open = (newState: IModalState) => {
    if (newState.component) {
      state.value = { component: markRaw(newState.component), componentProps: newState.componentProps, isOpen: true }
    }
  }

  const close = () => {
    state.value = { ...defaultState }
  }

  return {
    state,
    open,
    close
  }
})

export default useModalStore
