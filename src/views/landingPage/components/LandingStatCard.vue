<template>
  <div
    class="stat-card"
    :class="[`stat-card--${tone}`, { 'stat-card--compact': compact }]"
  >
    <div class="stat-card__text">
      <div class="d-flex align-center ga-3 mb-2">
        <div class="stat-card__icon">
          <v-icon :icon="icon" :size="compact ? 18 : 22" color="white" />
        </div>
        <BaseTypography
          :text="title"
          :variant="compact ? ITypographyVariant.h4 : ITypographyVariant.h2"
          class="font-weight-bold stat-card__title"
        />
      </div>
      <BaseTypography :text="subtitle" :variant="ITypographyVariant.body1" class="stat-card__subtitle" />
    </div>

    <div v-if="pills.length" class="stat-card__pills">
      <div v-for="pill in pills" :key="pill.label" class="stat-card__pill" :class="{ 'stat-card__pill--highlight': pill.highlight }">
        <v-icon :icon="pill.icon" size="16" />
        <span>{{ pill.label }}</span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'

withDefaults(
  defineProps<{
    icon: string
    title: string
    subtitle: string
    pills?: { label: string; icon: string; highlight?: boolean }[]
    tone?: 'green' | 'blue' | 'red'
    // Version réduite (padding/titre plus petits, pas de colonne de pastilles) pour deux cartes
    // côte à côte sur une même ligne plutôt qu'une carte pleine largeur.
    compact?: boolean
  }>(),
  { tone: 'green', pills: () => [], compact: false }
)
</script>

<style scoped>
.stat-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 32px;
  padding: 48px 56px;
  border-radius: 24px;
  background: linear-gradient(135deg, #22331f 0%, #101a0e 100%);
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.18);
}

.stat-card__text {
  max-width: 640px;
}

.stat-card__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.12);
  flex-shrink: 0;
}

.stat-card__title {
  color: white !important;
}

.stat-card__subtitle {
  color: rgba(255, 255, 255, 0.75) !important;
}

.stat-card__pills {
  display: flex;
  flex-direction: column;
  gap: 10px;
  flex-shrink: 0;
}

.stat-card__pill {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 16px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.08);
  color: rgba(255, 255, 255, 0.75);
  font-size: 0.85rem;
  font-weight: 600;
  white-space: nowrap;
}

.stat-card__pill--highlight {
  background: rgb(var(--v-theme-primary));
  color: white;
}

/* Variantes de couleur (demande explicite, pour distinguer les cartes entre elles) : même
   traitement sombre, teinte différente à chaque fois. */
.stat-card--blue {
  background: linear-gradient(135deg, #1a3a52 0%, #0a1826 100%);
}

.stat-card--blue .stat-card__pill--highlight {
  background: #38a1e8;
}

.stat-card--red {
  background: linear-gradient(135deg, #c23838 0%, #8a1f1f 100%);
}

.stat-card--red .stat-card__pill--highlight {
  background: #e35353;
}

/* Compact : deux cartes côte à côte (cf. `.landing-mini-row` dans LandingPage.vue) — padding et
   titre réduits, pas de colonne de pastilles (elles ne tiendraient pas à moitié largeur). */
.stat-card--compact {
  align-items: flex-start;
  padding: 28px 32px;
}

.stat-card--compact .stat-card__icon {
  width: 32px;
  height: 32px;
  border-radius: 10px;
}

.stat-card--compact .stat-card__text {
  max-width: none;
}

@media (max-width: 900px) {
  .stat-card {
    flex-direction: column;
    align-items: flex-start;
    padding: 32px 24px;
    text-align: left;
  }

  .stat-card__pills {
    width: 100%;
  }
}
</style>
