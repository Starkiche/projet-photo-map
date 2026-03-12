<template>
  <span v-if="isHtml" id="typography" :class="`text-${variant}`" :style="{ color: colorValue }" v-html="text"></span>
  <component v-else :is="component" id="typography" :class="`text-${variant}`" :style="{ color: colorValue }">
    {{ text }}
  </component>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'

interface IProps {
  variant: ITypographyVariant
  text?: string | number
  component?: 'div' | 'span' | 'p'
  isHtml?: boolean
  textColor?: string
}

const props = withDefaults(defineProps<IProps>(), {
  variant: ITypographyVariant.body1,
  text: '',
  component: 'div',
  isHtml: false,
  textColor: 'black900'
})

const colorValue = computed(() => {
  return `rgb(var(--v-theme-${props.textColor}))`
})
</script>
