<template>
  <div v-if="state.isOpen && state.component" id="modal-layout" @click.self="close">
    <component :is="state.component" v-bind="state.componentProps" @close="close" v-model="state.isOpen" />
  </div>
</template>

<script setup lang="ts">
import useModalStore from '@/stores/modalStore'
import { storeToRefs } from 'pinia'

const { close } = useModalStore()
const { state } = storeToRefs(useModalStore())
</script>
