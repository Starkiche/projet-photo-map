<template>
  <!-- Avertissement « site en cours de développement » (page de bienvenue et profils). -->
  <div class="dev-notice" role="note">
    <v-icon :icon="mdiHammerWrench" size="22" class="dev-notice__icon" />
    <div>
      <div class="dev-notice__title">Site en cours de développement</div>
      <p class="dev-notice__text">
        Photo Map n'est pas encore terminé à 100 % : certaines fonctionnalités peuvent évoluer, être incomplètes ou présenter des bugs.
        Merci de votre indulgence !
      </p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { mdiHammerWrench } from '@mdi/js'
</script>

<style scoped>
.dev-notice {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 12px 16px;
  border-radius: 16px;
  background: rgba(var(--v-theme-warning), 0.12);
  border: 1px solid rgba(var(--v-theme-warning), 0.35);
}

.dev-notice__icon {
  flex-shrink: 0;
  margin-top: 1px;
  color: rgb(var(--v-theme-warning));
}

.dev-notice__title {
  font-size: 0.9rem;
  font-weight: 700;
}

.dev-notice__text {
  margin: 2px 0 0;
  font-size: 0.8125rem;
  line-height: 1.45;
  color: rgba(var(--v-theme-on-surface), 0.8);
}
</style>
