<template>
  <div class="ville-grid">
    <div
      v-for="lieu in lieux"
      :key="lieu.id"
      class="ville-card"
      @click="emit('villeSelected', lieu.nom)"
    >
      <div
        class="ville-card-bg"
        :style="lieu.photo ? { backgroundImage: `url(${lieu.photo})` } : {}"
        :class="{ 'ville-card-bg--no-photo': !lieu.photo }"
      />
      <div class="ville-card-overlay" />
      <div class="ville-card-content">
        <BaseTypography
          :variant="ITypographyVariant.h3"
          :text="lieu.titreAffiche || lieu.nom"
          text-color="white"
          class="font-weight-bold ville-card-title"
        />
        <div class="ville-card-arrow">
          <v-icon :icon="mdiArrowRight" color="white" size="20" />
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { ILieu } from '@/interfaces/ILieu'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { mdiArrowRight } from '@mdi/js'

interface IProps {
  lieux: ILieu[]
}

defineProps<IProps>()
const emit = defineEmits<{ villeSelected: [nom: string] }>()
</script>

<style scoped lang="scss">
.ville-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 16px;
  padding: 0 4px;

  @media (max-width: 900px) {
    grid-template-columns: repeat(2, 1fr);
  }

  @media (max-width: 600px) {
    grid-template-columns: 1fr;
  }
}

.ville-card {
  position: relative;
  height: 200px;
  border-radius: 12px;
  overflow: hidden;
  cursor: pointer;

  &:hover .ville-card-bg {
    transform: scale(1.05);
  }

  &:hover .ville-card-arrow {
    opacity: 1;
    transform: translateX(0);
  }
}

.ville-card-bg {
  position: absolute;
  inset: 0;
  background-size: cover;
  background-position: center;
  background-color: rgb(var(--v-theme-primary));
  transition: transform 0.4s ease;
}

.ville-card-bg--no-photo {
  background: linear-gradient(135deg, rgb(var(--v-theme-primary)) 0%, rgba(var(--v-theme-primary), 0.6) 100%);
}

.ville-card-overlay {
  position: absolute;
  inset: 0;
  background: linear-gradient(to top, rgba(0,0,0,0.7) 0%, rgba(0,0,0,0.15) 60%, transparent 100%);
}

.ville-card-content {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  padding: 16px;
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
}

.ville-card-title {
  font-size: 1.2rem !important;
  line-height: 1.3 !important;
  text-shadow: 0 1px 4px rgba(0,0,0,0.4);
  color: white !important;
}

.ville-card-arrow {
  opacity: 0;
  transform: translateX(-6px);
  transition: opacity 0.25s ease, transform 0.25s ease;
  flex-shrink: 0;
}
</style>
