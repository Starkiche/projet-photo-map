<template>
  <button
    type="button"
    class="theme-toggle"
    :aria-label="isDarkMode ? 'Thème : sombre. Cliquer pour passer en mode clair.' : 'Thème : clair. Cliquer pour passer en mode sombre.'"
    :title="isDarkMode ? 'Thème : sombre' : 'Thème : clair'"
    @click="toggleTheme"
  >
    <!-- Lune (mode sombre actif) -->
    <svg v-if="isDarkMode" class="theme-toggle-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75">
      <path d="M21 14.5A8.5 8.5 0 0 1 9.5 3a7 7 0 1 0 11.5 11.5z" />
    </svg>
    <!-- Soleil (mode clair actif) -->
    <svg v-else class="theme-toggle-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75">
      <circle cx="12" cy="12" r="4.5" />
      <path
        d="M12 2v2M12 20v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M2 12h2M20 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"
      />
    </svg>
  </button>
</template>

<script setup lang="ts">
import { useThemeStore } from '@/stores/themeStore'
import { storeToRefs } from 'pinia'

const { isDarkMode } = storeToRefs(useThemeStore())
const { toggleTheme } = useThemeStore()
</script>

<style scoped>
/* Bouton icône rond (pas de switch/slider) — une seule icône affichée à la fois, celle du thème
   actuellement actif (pas celui vers lequel on bascule), avec un contour discret et un survol
   accentué en couleur primary. */
.theme-toggle {
  width: 36px;
  height: 36px;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border-radius: var(--pm-radius-pill);
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  background: transparent;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-75));
  cursor: pointer;
  transition:
    color 0.18s ease,
    border-color 0.18s ease,
    background-color 0.18s ease;
}

.theme-toggle:hover {
  color: rgb(var(--v-theme-primaryText));
  border-color: rgb(var(--v-theme-primary));
  background: rgba(var(--v-theme-primary), var(--pm-alpha-8));
}

.theme-toggle-icon {
  width: 18px;
  height: 18px;
  display: block;
}
</style>
