<template>
  <!-- Bloc d'un fournisseur (page Ressources & limites) : en-tête à sa couleur, contenu, liens vers
       son tableau de bord et ses tarifs. -->
  <section class="provider-card" :style="{ '--provider-color': color }">
    <header class="provider-card__head">
      <span class="provider-card__logo"><v-icon :icon="icon" size="20" color="pmWhite" /></span>
      <div class="flex-grow-1">
        <div class="provider-card__name">{{ name }}</div>
        <div class="provider-card__role">{{ role }}</div>
      </div>
      <span class="provider-card__plan">{{ plan }}</span>
    </header>
    <p v-if="purpose" class="provider-card__purpose">{{ purpose }}</p>
    <div class="provider-card__body">
      <slot />
    </div>
    <!-- Ce qui consomme chaque limite : replié par défaut. -->
    <div v-if="usages?.length" class="provider-card__usages">
      <button type="button" class="provider-card__usages-toggle" :aria-expanded="showUsages" @click="showUsages = !showUsages">
        <v-icon :icon="mdiLightningBoltOutline" size="16" />
        Ce qui consomme
        <v-icon :icon="mdiChevronDown" size="18" class="provider-card__chevron" :class="{ 'provider-card__chevron--open': showUsages }" />
      </button>
      <v-expand-transition>
        <ul v-show="showUsages" class="provider-card__usages-list">
          <li v-for="usage in usages" :key="usage.label">
            <strong>{{ usage.label }}</strong>
            <span>{{ usage.detail }}</span>
          </li>
        </ul>
      </v-expand-transition>
    </div>
    <footer class="provider-card__links">
      <a v-if="dashboardUrl" :href="dashboardUrl" target="_blank" rel="noopener">
        Tableau de bord <v-icon :icon="mdiOpenInNew" size="12" />
      </a>
      <a v-if="pricingUrl" :href="pricingUrl" target="_blank" rel="noopener">
        Limites du plan <v-icon :icon="mdiOpenInNew" size="12" />
      </a>
    </footer>
  </section>
</template>

<script setup lang="ts">
import { mdiChevronDown, mdiLightningBoltOutline, mdiOpenInNew } from '@mdi/js'
import { ref } from 'vue'

// `plan` : pastille de l'en-tête ; `purpose` : à quoi sert le service ; `usages` : ce qui consomme chaque limite (volet dépliable).
withDefaults(defineProps<{
  plan?: string
  name: string
  role: string
  icon: string
  color: string
  dashboardUrl?: string
  pricingUrl?: string
  purpose?: string
  usages?: { label: string; detail: string }[]
}>(), { plan: 'Plan gratuit' })

const showUsages = ref(false)
</script>

<style scoped>
.provider-card {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border-radius: var(--pm-radius-xl);
  background: rgb(var(--v-theme-surface));
  box-shadow:
    var(--pm-ring), var(--pm-shadow-md);
}

.provider-card__head {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px 18px;
  background: linear-gradient(135deg, color-mix(in srgb, var(--provider-color) 16%, transparent), transparent 75%);
  border-bottom: 1px solid rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
}

.provider-card__logo {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 42px;
  height: 42px;
  border-radius: var(--pm-radius-md);
  background: var(--provider-color);
  box-shadow: var(--pm-shadow-primary);
}

.provider-card__name {
  font-size: var(--pm-text-lg);
  font-weight: 800;
}

.provider-card__role {
  font-size: var(--pm-text-xs);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.provider-card__plan {
  padding: 3px 10px;
  border-radius: var(--pm-radius-pill);
  background: color-mix(in srgb, var(--provider-color) 18%, transparent);
  font-size: var(--pm-text-2xs);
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

.provider-card__purpose {
  margin: 0;
  padding: 14px 18px 0;
  font-size: var(--pm-text-sm);
  line-height: 1.5;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-75));
}

.provider-card__usages {
  margin: 0 18px 14px;
  border-radius: var(--pm-radius-lg);
  background: color-mix(in srgb, var(--provider-color) 7%, transparent);
}

.provider-card__usages-toggle {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  padding: 10px 12px;
  border: none;
  background: none;
  color: inherit;
  font-size: var(--pm-text-sm);
  font-weight: 800;
  text-align: left;
  cursor: pointer;
}

.provider-card__chevron {
  margin-left: auto;
  transition: transform 0.2s ease;
}

.provider-card__chevron--open {
  transform: rotate(180deg);
}

.provider-card__usages-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 0;
  padding: 0 12px 12px 30px;
  font-size: var(--pm-text-sm);
  line-height: 1.45;
}

.provider-card__usages-list li {
  display: flex;
  flex-direction: column;
}

.provider-card__usages-list span {
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.provider-card__links {
  display: flex;
  gap: 16px;
  padding: 12px 18px;
  border-top: 1px solid rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
}

.provider-card__links a {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: var(--pm-text-sm);
  font-weight: 700;
  color: rgb(var(--v-theme-primaryText));
  text-decoration: none;
}
</style>
