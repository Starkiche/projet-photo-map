<template>
  <BaseDialog card-class="stats-modal-card rounded-xl" card-style="width: 760px; max-width: 92vw;" title-class="stats-modal-title">
    <template #dialog-title>
      <BaseTypography :variant="ITypographyVariant.h3" text="Statistiques" class="font-weight-bold" />
    </template>

    <template #dialog-text>
      <div class="stats-modal-scroll">
        <HomeStats :username="username" hide-header />
      </div>
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
import BaseDialog from '@/components/ui-kit/containment/BaseDialog.vue'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import HomeStats from './HomeStats.vue'

defineProps<{ username: string }>()
</script>

<style scoped>
.stats-modal-scroll {
  max-height: 75vh;
  overflow-y: auto;
}
</style>

<!-- Non scopé, volontairement : v-dialog téléporte son contenu (v-card-title compris) hors de
     l'arbre DOM de ce composant, un `:deep()` en <style scoped> ne l'atteindrait donc jamais
     malgré les apparences (même constat que ModalFollowList.vue). -->
<style>
.stats-modal-title {
  position: relative;
  justify-content: center;
  padding: 24px 24px 16px;
}
</style>
