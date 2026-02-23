<template>
  <v-textarea v-model="model" auto-grow rows="2" :placeholder="placeholder">
    <template #label>
      <span class="text-body-2">{{ label }}</span>
      <span class="text-red" v-if="required"><strong> *</strong></span>
    </template>
  </v-textarea>
</template>

<script lang="ts" setup>
interface IProps {
  required?: boolean
  label?: string
  placeholder?: string
}

withDefaults(defineProps<IProps>(), {
  required: false,
  placeholder: ''
})

const [model] = defineModel<string | null>({
  default: ''
})
</script>
