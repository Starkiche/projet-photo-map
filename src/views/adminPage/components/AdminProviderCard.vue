<template>
  <!-- Bloc d'un fournisseur (page Ressources & limites) : en-tête à sa couleur, contenu, liens vers
       son tableau de bord et ses tarifs. -->
  <section class="provider-card" :style="{ '--provider-color': color }">
    <header class="provider-card__head">
      <span class="provider-card__logo"><v-icon :icon="icon" size="22" color="#fff" /></span>
      <div class="flex-grow-1">
        <div class="provider-card__name">{{ name }}</div>
        <div class="provider-card__role">{{ role }}</div>
      </div>
      <span class="provider-card__plan">Plan gratuit</span>
    </header>
    <div class="provider-card__body">
      <slot />
    </div>
    <footer class="provider-card__links">
      <a v-if="dashboardUrl" :href="dashboardUrl" target="_blank" rel="noopener">
        Tableau de bord <v-icon :icon="mdiOpenInNew" size="13" />
      </a>
      <a v-if="pricingUrl" :href="pricingUrl" target="_blank" rel="noopener">
        Limites du plan <v-icon :icon="mdiOpenInNew" size="13" />
      </a>
    </footer>
  </section>
</template>

<script setup lang="ts">
import { mdiOpenInNew } from '@mdi/js'

defineProps<{ name: string; role: string; icon: string; color: string; dashboardUrl?: string; pricingUrl?: string }>()
</script>

<style scoped>
.provider-card {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border-radius: 24px;
  background: rgb(var(--v-theme-surface));
  box-shadow:
    0 0 0 1px rgba(var(--v-theme-on-surface), 0.06),
    0 8px 22px rgba(0, 0, 0, 0.06);
}

.provider-card__head {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px 18px;
  background: linear-gradient(135deg, color-mix(in srgb, var(--provider-color) 16%, transparent), transparent 75%);
  border-bottom: 1px solid rgba(var(--v-theme-on-surface), 0.06);
}

.provider-card__logo {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 42px;
  height: 42px;
  border-radius: 13px;
  background: var(--provider-color);
  box-shadow: 0 6px 14px color-mix(in srgb, var(--provider-color) 40%, transparent);
}

.provider-card__name {
  font-size: 1.05rem;
  font-weight: 800;
}

.provider-card__role {
  font-size: 0.75rem;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.provider-card__plan {
  padding: 3px 10px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--provider-color) 18%, transparent);
  font-size: 0.6875rem;
  font-weight: 800;
  white-space: nowrap;
}

.provider-card__body {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 16px;
  padding: 18px;
}

.provider-card__links {
  display: flex;
  gap: 16px;
  padding: 12px 18px;
  border-top: 1px solid rgba(var(--v-theme-on-surface), 0.06);
}

.provider-card__links a {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 0.8125rem;
  font-weight: 700;
  color: rgb(var(--v-theme-primary));
  text-decoration: none;
}
</style>
