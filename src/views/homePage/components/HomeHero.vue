<template>
  <div class="hero-parallax">
    <div class="hero-overlay">
      <div class="hero-frame">
        <BaseTypography text="Martin Couderc" :variant="ITypographyVariant.h1" class="hero-title" />
        <BaseTypography text="Photographe en voyage" :variant="ITypographyVariant.body1" class="hero-subtitle" />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
</script>

<style>
.hero-parallax {
  width: 100%;
  height: 90vh;
  background-image: url('@/assets/images/BG_HomePage_2.jpg');
  background-attachment: fixed;
  background-size: cover;
  background-position: center;
  position: relative;
}

.hero-overlay {
  position: absolute;
  inset: 0;
  background: rgba(0, 0, 0, 0.35);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
}

.hero-frame {
  border: 6px solid white;
  padding: 64px 88px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  width: fit-content;
}

.hero-title {
  color: #fff !important;
  font-weight: 700;
  text-shadow: 0 2px 8px rgba(0, 0, 0, 0.5);
}

.hero-subtitle {
  color: rgba(255, 255, 255, 0.85) !important;
  text-shadow: 0 1px 4px rgba(0, 0, 0, 0.4);
  font-style: italic;
}
</style>
