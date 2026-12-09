<template>
  <!-- Bouton icône rond de la charte (Admin › Charte graphique › Boutons) : seule source pour fermer,
       flèches, menus, actions posées sur une photo… Variantes :
        - plain : sans fond, couleur du texte autour (verte avec tone="primary", blanche sur fond sombre
          avec tone="light") ;
        - frost : blanc (verre clair), sur une photo, une carte ou flottant au-dessus du contenu ;
        - solid : plein vert.
       Tailles : sm 30 px, md 36 px, lg 44 px, xl 52 px (bouton flottant). Le positionnement (absolute, marges…) reste au parent,
       via sa propre classe. Avec `to`, c'est un lien. -->
  <component
    :is="to ? RouterLink : 'button'"
    v-bind="to ? { to } : { type: 'button', disabled: disabled || loading }"
    class="pm-icon-btn"
    :class="[`pm-icon-btn--${variant}`, `pm-icon-btn--${size}`, tone !== 'neutral' && `pm-icon-btn--${tone}`]"
    :aria-label="label"
    :title="label"
  >
    <v-progress-circular v-if="loading" indeterminate :size="ICON_SIZES[size]" width="2" />
    <v-icon v-else :icon="icon" :size="ICON_SIZES[size]" />
    <slot />
  </component>
</template>

<script setup lang="ts">
import { RouterLink, type RouteLocationRaw } from 'vue-router'

withDefaults(
  defineProps<{
    icon: string
    // Texte lu par les lecteurs d'écran et infobulle.
    label: string
    size?: 'sm' | 'md' | 'lg' | 'xl'
    variant?: 'plain' | 'frost' | 'solid'
    // Icône verte (primary, variantes plain et frost) ou blanche sur fond sombre (light, plain).
    tone?: 'neutral' | 'primary' | 'light' | 'danger'
    disabled?: boolean
    // Roue de chargement à la place de l'icône (bouton inactif pendant ce temps).
    loading?: boolean
    to?: RouteLocationRaw
  }>(),
  { size: 'md', variant: 'plain', tone: 'neutral', disabled: false, loading: false, to: undefined }
)

const ICON_SIZES = { sm: 16, md: 20, lg: 24, xl: 24 } as const
</script>

<style scoped>
.pm-icon-btn {
  display: inline-grid;
  flex-shrink: 0;
  place-items: center;
  padding: 0;
  border: none;
  border-radius: 50%;
  background: none;
  color: inherit;
  text-decoration: none;
  cursor: pointer;
  appearance: none;
  -webkit-tap-highlight-color: transparent;
  transition:
    background 0.15s ease,
    box-shadow 0.15s ease,
    scale 0.15s ease;
}

.pm-icon-btn:focus-visible {
  outline: none;
  box-shadow: var(--pm-ring-focus);
}

.pm-icon-btn:active:not(:disabled) {
  scale: 0.94;
}

.pm-icon-btn:disabled {
  opacity: var(--pm-alpha-35);
  cursor: default;
}

/* Tailles */
.pm-icon-btn--sm {
  width: 30px;
  height: 30px;
}

.pm-icon-btn--md {
  width: 36px;
  height: 36px;
}

.pm-icon-btn--lg {
  width: 44px;
  height: 44px;
}

.pm-icon-btn--xl {
  width: 52px;
  height: 52px;
}

/* Sans fond */
.pm-icon-btn--plain:hover:not(:disabled) {
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
}



/* Verre clair (flottant) */
.pm-icon-btn--frost {
  border: 1px solid rgba(var(--v-theme-on-surface), var(--pm-alpha-12));
  background: rgba(var(--v-theme-surface), var(--pm-alpha-75));
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  color: rgb(var(--v-theme-on-surface));
  box-shadow: var(--pm-shadow-md);
}

.pm-icon-btn--frost:hover:not(:disabled) {
  background: rgb(var(--v-theme-surface));
}

/* Plein vert */
.pm-icon-btn--solid {
  background: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-pmWhite));
  box-shadow: var(--pm-shadow-sm);
}

.pm-icon-btn--solid:hover:not(:disabled) {
  box-shadow: var(--pm-shadow-primary);
}

/* Teintes (après les variantes : elles priment) */
.pm-icon-btn--primary {
  color: rgb(var(--v-theme-primaryText));
}

.pm-icon-btn--primary:hover:not(:disabled) {
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
}

.pm-icon-btn--danger {
  color: rgb(var(--v-theme-error));
}

.pm-icon-btn--danger:hover:not(:disabled) {
  background: rgba(var(--v-theme-error), var(--pm-alpha-12));
}

.pm-icon-btn--light {
  color: rgb(var(--v-theme-pmWhite));
}

.pm-icon-btn--light:hover:not(:disabled) {
  background: rgba(var(--v-theme-pmWhite), var(--pm-alpha-18));
}
</style>
