<template>
  <v-autocomplete :clearable="isClearable">
    <template v-if="label" #label>
      <span class="text-body-2">{{ label }}</span>
      <span class="text-red" v-if="required"><strong> *</strong></span>
    </template>
  </v-autocomplete>
</template>

<script lang="ts" setup>
interface IProps {
  required?: boolean
  isClearable?: boolean
  label?: string
}

withDefaults(defineProps<IProps>(), {
  required: false,
  isClearable: true
})
</script>
