<template>
  <v-select clearable>
    <template v-if="label" #label>
      <span class="text-body-2">{{ label }}</span>
      <span class="text-red" v-if="required"><strong> *</strong></span>
    </template>
    <template v-slot:selection="{ item }">
      <v-img v-if="item.raw.asset" :src="item.raw.asset" width="1em" height="0.75em" class="me-2" aspect-ratio="16/9" />
      {{ item.title }}
    </template>
    <template v-slot:item="{ props, item }">
      <v-list-item :prepend-avatar="item.raw.asset" class="d-flex text-body-2" v-bind="props"> </v-list-item>
    </template>
  </v-select>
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
