<template>
  <v-autocomplete v-bind="$attrs" :clearable="isClearable" item-title="label" item-value="value">
    <template v-if="label" #label>
      <span class="text-body-2">{{ label }}</span>
      <span class="text-red" v-if="required"><strong> *</strong></span>
    </template>
    <template v-if="$slots.item" #item="itemProps">
      <slot name="item" v-bind="itemProps" />
    </template>
    <template v-if="$slots.chip" #chip="chipProps">
      <slot name="chip" v-bind="chipProps" />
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
