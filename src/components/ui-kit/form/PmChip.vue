<template>
  <!-- Pastille de la charte (Admin › Charte graphique › Boutons cibles) : seule source pour les choix
       — filtres, tris, onglets, bascules de vue, tags. Pilule ; `active` : pleine verte.
       Tailles : sm 28 px (tags), md 34 px. Texte : prop `text` ou contenu. Avec `to`, c'est un lien. -->
  <component
    :is="to ? RouterLink : 'button'"
    v-bind="to ? { to } : { type: 'button', disabled }"
    class="pm-chip"
    :class="[`pm-chip--${size}`, { 'pm-chip--active': active }]"
    :aria-pressed="to ? undefined : active"
  >
    <v-icon v-if="icon" :icon="icon" :size="size === 'sm' ? 14 : 16" />
    <slot>{{ text }}</slot>
  </component>
</template>

<script setup lang="ts">
import { RouterLink, type RouteLocationRaw } from 'vue-router'

withDefaults(
  defineProps<{
    text?: string
    active?: boolean
    icon?: string
    size?: 'sm' | 'md'
    disabled?: boolean
    to?: RouteLocationRaw
  }>(),
  { text: '', active: false, icon: undefined, size: 'md', disabled: false, to: undefined }
)
</script>

<style scoped>
.pm-chip {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  gap: 6px;
  border: 1px solid rgba(var(--v-theme-on-surface), var(--pm-alpha-12));
  border-radius: var(--pm-radius-pill);
  background: rgb(var(--v-theme-surface));
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-75));
  font-family: inherit;
  font-weight: 700;
  line-height: 1;
  text-decoration: none;
  white-space: nowrap;
  cursor: pointer;
  appearance: none;
  -webkit-tap-highlight-color: transparent;
  transition:
    background 0.15s ease,
    color 0.15s ease,
    border-color 0.15s ease;
}

.pm-chip--md {
  height: 34px;
  padding: 0 14px;
  font-size: var(--pm-text-sm);
}

.pm-chip--sm {
  height: 28px;
  padding: 0 11px;
  font-size: var(--pm-text-xs);
}

.pm-chip:hover:not(:disabled) {
  border-color: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-primaryText));
}

.pm-chip:focus-visible {
  outline: none;
  box-shadow: var(--pm-ring-focus);
}

.pm-chip--active,
.pm-chip--active:hover:not(:disabled) {
  border-color: rgb(var(--v-theme-primary));
  background: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-pmWhite));
}

.pm-chip:disabled {
  opacity: var(--pm-alpha-35);
  cursor: default;
}
</style>
