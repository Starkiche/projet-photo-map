<template>
  <div v-if="state.isOpen && state.component" id="modal-layout" @click.self="close">
    <component
      :is="state.component"
      v-bind="{ ...state.componentProps, modelValue: state.isOpen }"
      @update:modelValue="handleModelUpdate"
      @close="close"
    />
  </div>
</template>

<script setup lang="ts">
import useModalStore from '@/stores/modalStore'
import { storeToRefs } from 'pinia'

const { close } = useModalStore()
const { state } = storeToRefs(useModalStore())

const handleModelUpdate = (val: unknown) => {
  if (!val) close()
}
</script>
