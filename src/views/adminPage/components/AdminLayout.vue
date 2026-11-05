<template>
  <!-- Cadre commun des pages admin : bandeau dégradé (titre, sous-titre, retour au profil) et
       navigation entre les pages (Vue d'ensemble, Gestion, Ressources & limites, Finances). -->
  <div class="admin-layout">
    <header class="admin-hero">
      <div class="admin-hero__glow" />
      <div class="admin-hero__content">
        <span class="admin-hero__icon"><v-icon :icon="icon" size="30" color="pmWhite" /></span>
        <div class="flex-grow-1">
          <div class="admin-hero__eyebrow">Administration</div>
          <h1 class="admin-hero__title">{{ title }}</h1>
          <p v-if="subtitle" class="admin-hero__subtitle">{{ subtitle }}</p>
        </div>
        <button type="button" class="admin-hero__back" @click="router.push(homeRoute())">
          <v-icon :icon="mdiArrowLeft" size="18" />
          <span>Mon profil</span>
        </button>
      </div>
      <slot name="hero" />
    </header>

    <nav class="admin-nav" aria-label="Pages d'administration">
      <router-link
        v-for="item in NAV"
        :key="item.name"
        :to="{ name: item.name }"
        class="admin-nav__item"
        :class="{ 'admin-nav__item--active': route.name === item.name }"
      >
        <v-icon :icon="item.icon" size="18" />
        {{ item.label }}
      </router-link>
    </nav>

    <slot />
  </div>
</template>

<script setup lang="ts">
import { useHomeRoute } from '@/composables/utils/useHomeRoute'
import router from '@/router'
import RouteName from '@/router/RouteName'
import { mdiArrowLeft, mdiCogOutline, mdiGaugeLow, mdiPaletteOutline, mdiViewDashboardOutline, mdiWalletOutline } from '@mdi/js'
import { useRoute } from 'vue-router'

defineProps<{ title: string; subtitle?: string; icon: string }>()

const route = useRoute()
const { homeRoute } = useHomeRoute()

const NAV = [
  { name: RouteName.ADMIN, label: "Vue d'ensemble", icon: mdiViewDashboardOutline },
  { name: RouteName.ADMIN_MANAGE, label: 'Gestion', icon: mdiCogOutline },
  { name: RouteName.ADMIN_RESOURCES, label: 'Ressources & limites', icon: mdiGaugeLow },
  { name: RouteName.ADMIN_FINANCES, label: 'Finances', icon: mdiWalletOutline },
  { name: RouteName.ADMIN_DESIGN, label: 'Charte graphique', icon: mdiPaletteOutline }
]
</script>

<style scoped>
.admin-layout {
  max-width: 1180px;
  margin: 0 auto;
  padding: 20px 16px 96px;
}

.admin-hero {
  position: relative;
  overflow: hidden;
  padding: 26px 26px 24px;
  border-radius: var(--pm-radius-xl);
  background: linear-gradient(135deg, rgb(var(--v-theme-primary)) 0%, rgba(var(--v-theme-primary), var(--pm-alpha-75)) 55%, rgb(var(--v-theme-pmForest)) 100%);
  color: rgb(var(--v-theme-pmWhite));
  box-shadow: var(--pm-shadow-primary);
}

.admin-hero__glow {
  position: absolute;
  top: -120px;
  right: -80px;
  width: 340px;
  height: 340px;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(var(--v-theme-pmWhite), var(--pm-alpha-25)) 0%, rgba(var(--v-theme-pmWhite), 0) 70%);
  pointer-events: none;
}

.admin-hero__content {
  position: relative;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 16px;
}

.admin-hero__icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 58px;
  height: 58px;
  border-radius: var(--pm-radius-lg);
  background: rgba(var(--v-theme-pmWhite), var(--pm-alpha-18));
  backdrop-filter: blur(6px);
}

.admin-hero__eyebrow {
  font-size: var(--pm-text-xs);
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  opacity: var(--pm-alpha-75);
}

.admin-hero__title {
  margin: 2px 0 0;
  font-size: var(--pm-text-3xl);
  font-weight: 800;
  line-height: 1.2;
}

.admin-hero__subtitle {
  margin: 4px 0 0;
  font-size: var(--pm-text-md);
  opacity: var(--pm-alpha-90);
}

.admin-hero__back {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 14px;
  border: none;
  border-radius: var(--pm-radius-pill);
  background: rgba(var(--v-theme-pmWhite), var(--pm-alpha-18));
  color: rgb(var(--v-theme-pmWhite));
  font-size: var(--pm-text-sm);
  font-weight: 700;
  cursor: pointer;
  transition: background 0.15s ease;
}

.admin-hero__back:hover {
  background: rgba(var(--v-theme-pmWhite), var(--pm-alpha-25));
}

.admin-nav {
  display: flex;
  gap: 8px;
  margin: 16px 0 24px;
  overflow-x: auto;
  scrollbar-width: none;
}

.admin-nav__item {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  gap: 8px;
  padding: 9px 16px;
  border-radius: var(--pm-radius-pill);
  background: rgb(var(--v-theme-surface));
  box-shadow: var(--pm-ring);
  color: inherit;
  font-size: var(--pm-text-md);
  font-weight: 700;
  text-decoration: none;
  transition:
    background 0.15s ease,
    color 0.15s ease;
}

.admin-nav__item:hover {
  background: rgba(var(--v-theme-primary), var(--pm-alpha-8));
}

.admin-nav__item--active {
  background: rgb(var(--v-theme-primary));
  box-shadow: none;
  color: rgb(var(--v-theme-pmWhite));
}

@media (max-width: 600px) {
  .admin-hero {
    padding: 20px 18px;
    border-radius: var(--pm-radius-xl);
  }

  .admin-hero__title {
    font-size: var(--pm-text-2xl);
  }
}
</style>
