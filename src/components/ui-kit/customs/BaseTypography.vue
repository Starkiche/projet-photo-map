<template>
  <span v-if="isHtml" id="typography" :class="`text-${variant}`" v-html="text"></span>
  <component v-else :is="component" id="typography" :class="`text-${variant}`">
    {{ text }}
  </component>
</template>

<script setup lang="ts">
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'

interface IProps {
  variant: ITypographyVariant
  text?: string | number
  component?: 'div' | 'span' | 'p'
  isHtml?: boolean
}

withDefaults(defineProps<IProps>(), {
  variant: ITypographyVariant.body1,
  text: '',
  component: 'div',
  isHtml: false
})
</script>
