<template>
  <span v-if="isHtml" id="typography" :class="variantClass" :style="{ color: colorValue }" v-html="text"></span>
  <component v-else :is="component" id="typography" :class="variantClass" :style="{ color: colorValue }">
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

// Classe de l'échelle unique des tailles (typography.scss / tokens.scss) pour chaque variante,
// plutôt que les classes de texte de Vuetify (text-h1, text-body-2…).
const VARIANT_CLASSES: Record<ITypographyVariant, string> = {
  [ITypographyVariant.h1]: 'pm-text-3xl',
  [ITypographyVariant.h2]: 'pm-text-2xl',
  [ITypographyVariant.h3]: 'pm-text-xl',
  [ITypographyVariant.h4]: 'pm-text-lg',
  [ITypographyVariant.h5]: 'pm-text-2xl',
  [ITypographyVariant.h6]: 'pm-text-xl font-weight-medium',
  [ITypographyVariant.body1]: 'pm-text-lg',
  [ITypographyVariant.body2]: 'pm-text-xs',
  [ITypographyVariant.body3]: 'pm-text-2xs',
  [ITypographyVariant.subtitle1]: 'pm-text-lg',
  [ITypographyVariant.subtitle2]: 'pm-text-md font-weight-medium',
  [ITypographyVariant.button]: 'pm-text-md',
  [ITypographyVariant.caption]: 'pm-text-xs',
  [ITypographyVariant.overline]: 'pm-text-xs'
}
const variantClass = computed(() => VARIANT_CLASSES[props.variant])

const colorValue = computed(() => {
  return `rgb(var(--v-theme-${props.textColor}))`
})
</script>
