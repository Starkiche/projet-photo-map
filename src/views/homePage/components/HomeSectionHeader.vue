<template>
  <!-- Trait horizontal avec l'icône au centre (centrée verticalement sur le trait), puis le titre
       centré en dessous. Balisage explicite (pas le contenu de v-divider) pour garantir cette
       disposition. -->
  <div v-if="!hideDivider" class="section-header-divider mx-5 mt-10">
    <span class="section-header-divider__line" />
    <v-avatar class="section-header-divider__icon border border-primary border-opacity-100" :icon="icon" size="36" />
    <span class="section-header-divider__line" />
  </div>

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

<style scoped>
.section-header-divider {
  display: flex;
  align-items: center;
  gap: 12px;
}

.section-header-divider__line {
  flex: 1 1 auto;
  height: 2px;
  background: rgb(var(--v-theme-primary));
}

.section-header-divider__icon {
  flex-shrink: 0;
}
</style>
