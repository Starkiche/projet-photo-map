<template>
  <v-text-field :loading="isLoading" v-model="model" ref="textFieldRef">
    <template #label>
      <span class="text-body-2">{{ label }}</span>
      <span class="text-red" v-if="required"><strong> *</strong></span>
    </template>
    <template v-slot:prepend v-if="showCircleLoader && isLoading">
      <v-progress-circular class="ms-3" indeterminate />
    </template>
  </v-text-field>
</template>

<script lang="ts" setup>
import { ref } from 'vue'

interface IProps {
  required?: boolean
  label?: string
  isLoading?: boolean
  showCircleLoader?: boolean
}

withDefaults(defineProps<IProps>(), {
  required: false,
  isLoading: false,
  showCircleLoader: false
})

const [model, modifiers] = defineModel<string | number | null>({
  set(value) {
    if (modifiers.clearSpaces) {
      return String(value).replace(/\s/g, '')
    }
    return value
  }
})

const textFieldRef = ref(null)

defineExpose({
  textFieldRef
})
</script>
