<template>
  <v-card class="mt-3 mb-3" :variant="variant" :color="color" :border="border">
    <v-card-item :class="` bg-${headerBg} ${showHeaderBorder ? 'border-b-sm' : ''}`" v-if="slots['card-header']">
      <v-card-title id="header">
        <slot name="card-header"></slot>
      </v-card-title>
    </v-card-item>

    <v-card-text class="mt-3 pt-2 pb-0 mb-0 w-100" v-if="slots['card-body']">
      <slot name="card-body"></slot>
    </v-card-text>

    <v-card-actions class="d-flex justify-end" v-if="slots['card-footer']">
      <slot name="card-footer"></slot>
    </v-card-actions>
  </v-card>
</template>

<script setup lang="ts">
import { VARIANT_CARD, type IVariantCard } from '@/interfaces/Variant'

interface IProps {
  variant?: IVariantCard
  color?: string
  headerBg?: string
  border?: string | number | boolean
  showHeaderBorder?: boolean
}
withDefaults(defineProps<IProps>(), {
  variant: VARIANT_CARD.FLAT,
  color: 'light',
  border: 'none',
  headerBg: '',
  showHeaderBorder: true
})
const slots = defineSlots()
</script>
