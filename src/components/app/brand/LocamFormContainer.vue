<template>
  <v-sheet color="mainBg" rounded class="px-3 pt-3 pb-3 mb-5 border">
    <BaseTypography v-if="!!title" :variant="variant" :text="title" class="pb-3 text-black300" />
    <slot></slot>
  </v-sheet>
</template>

<script setup lang="ts">
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'

interface IProps {
  title?: string
  variant?: ITypographyVariant
}

withDefaults(defineProps<IProps>(), {
  title: '',
  variant: ITypographyVariant.body2
})
</script>
