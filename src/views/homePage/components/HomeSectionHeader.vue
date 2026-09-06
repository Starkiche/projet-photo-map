<template>
  <v-divider v-if="!hideDivider" color="primary" :content-offset="[12, 2.5]" opacity="1" thickness="2" class="mx-5 mt-10">
    <v-avatar class="border border-primary border-opacity-100" :icon="icon" size="36" />
  </v-divider>

  <BaseTypography
    class="d-flex justify-center mt-3 mb-2 text-black300 font-weight-bold"
    :class="{ 'mt-10': hideDivider }"
    :text="title"
    :variant="ITypographyVariant.h3"
  />
</template>

<script setup lang="ts">
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'

defineProps<{ icon: string; title: string; hideDivider?: boolean }>()
</script>
