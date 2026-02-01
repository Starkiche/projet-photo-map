<template>
  <v-textarea auto-grow rows="2">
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
}

withDefaults(defineProps<IProps>(), {
  required: false
})
</script>
