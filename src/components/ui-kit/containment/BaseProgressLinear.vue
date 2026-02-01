<template>
  <v-progress-linear
    v-if="progression != '0'"
    :model-value="progression"
    :color="color"
    :height="height"
    rounded
  ></v-progress-linear>
</template>

<script setup lang="ts">
interface IProps {
  progression: string
  color?: string
  height?: string
}

withDefaults(defineProps<IProps>(), {
  progression: '0',
  color: 'primary',
  height: '4'
})
</script>
