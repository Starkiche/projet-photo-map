<template>
  <div class="section-media" :class="{ 'section-media--image': image }">
    <LandingPhoneFrame v-if="image && phone" :src="image" :alt="label" />
    <img v-else-if="image" :src="image" :alt="label" class="section-media__img" />
    <div v-else class="section-media__placeholder">
      <v-icon :icon="icon" size="48" color="primaryText" />
      <span class="section-media__label">{{ label }}</span>
      <span class="section-media__soon">Image à venir</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import LandingPhoneFrame from './LandingPhoneFrame.vue'

// `phone` : capture mobile, affichée dans un cadre de smartphone.
defineProps<{ icon: string; label: string; image?: string; phone?: boolean }>()
</script>

<style scoped>
.section-media {
  width: 100%;
  height: 100%;
  overflow: hidden;
  border-radius: var(--pm-radius-xl);
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-4));
  box-shadow: var(--pm-shadow-lg);
}

/* Image : pas de cadre, l'image seule, centrée, dans sa proportion d'origine. Jamais agrandie
   au-delà de sa taille réelle (les captures sont petites, elles deviendraient floues), réduite
   seulement si la place manque. */
.section-media--image {
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: visible;
  border-radius: 0;
  background: none;
  box-shadow: none;
}

.section-media__img {
  display: block;
  max-width: 100%;
  max-height: 100%;
  width: auto;
  height: auto;
  border-radius: var(--pm-radius-lg);
  box-shadow: var(--pm-shadow-lg);
}

.section-media__placeholder {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 100%;
  min-height: 240px;
  padding: 24px;
  text-align: center;
}

.section-media__label {
  margin-top: 6px;
  font-weight: 600;
}

.section-media__soon {
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
  font-size: var(--pm-text-sm);
  font-style: italic;
}
</style>
