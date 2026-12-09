<template>
  <!-- Bouton d'action de la charte (Admin › Charte graphique › Boutons cibles) : seule source pour les
       boutons avec du texte. Rectangle arrondi 8 px.
        - variant : fill (plein vert, action principale), outline (contour, secondaire), text (discret) ;
        - tone="danger" : en rouge (plein = suppression, contour / texte = action à risque) ;
        - size : sm 32 px, md 40 px, lg 48 px ; block : toute la largeur.
       Avec `to` c'est un lien de l'appli, avec `href` un lien externe. Texte : prop `text` ou contenu. -->
  <component
    :is="to ? RouterLink : href ? 'a' : 'button'"
    v-bind="to ? { to } : href ? { href, target, rel: target === '_blank' ? 'noopener' : undefined } : { type, disabled: disabled || loading }"
    class="pm-btn"
    :class="[
      `pm-btn--${variant}`,
      `pm-btn--${size}`,
      { 'pm-btn--danger': tone === 'danger', 'pm-btn--block': block, 'pm-btn--loading': loading, 'pm-btn--disabled': disabled }
    ]"
    :aria-busy="loading || undefined"
  >
    <span class="pm-btn__content">
      <v-icon v-if="icon" :icon="icon" :size="ICON_SIZES[size]" />
      <slot>{{ text }}</slot>
      <v-icon v-if="appendIcon" :icon="appendIcon" :size="ICON_SIZES[size]" />
    </span>
    <v-progress-circular v-if="loading" indeterminate :size="ICON_SIZES[size]" width="2" class="pm-btn__spinner" />
  </component>
</template>

<script setup lang="ts">
import { RouterLink, type RouteLocationRaw } from 'vue-router'

withDefaults(
  defineProps<{
    text?: string
    variant?: 'fill' | 'outline' | 'text'
    tone?: 'default' | 'danger'
    size?: 'sm' | 'md' | 'lg'
    // Icône avant le texte, et après.
    icon?: string
    appendIcon?: string
    loading?: boolean
    disabled?: boolean
    block?: boolean
    type?: 'button' | 'submit'
    to?: RouteLocationRaw
    href?: string
    target?: string
  }>(),
  {
    text: '',
    variant: 'fill',
    tone: 'default',
    size: 'md',
    icon: undefined,
    appendIcon: undefined,
    loading: false,
    disabled: false,
    block: false,
    type: 'button',
    to: undefined,
    href: undefined,
    target: undefined
  }
)

const ICON_SIZES = { sm: 16, md: 18, lg: 20 } as const
</script>

<style scoped>
.pm-btn {
  --pm-btn-color: var(--v-theme-primary);
  /* Texte des variantes contour / texte : primaryText, lisible aussi sur fond sombre. */
  --pm-btn-text-color: var(--v-theme-primaryText);
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  max-width: 100%;
  border: 1px solid transparent;
  border-radius: var(--pm-radius-sm);
  background: none;
  font-family: inherit;
  font-weight: 700;
  letter-spacing: normal;
  line-height: 1;
  text-decoration: none;
  text-transform: none;
  white-space: nowrap;
  cursor: pointer;
  appearance: none;
  -webkit-tap-highlight-color: transparent;
  transition:
    background 0.15s ease,
    box-shadow 0.15s ease,
    scale 0.15s ease;
}

.pm-btn--danger {
  --pm-btn-color: var(--v-theme-error);
  --pm-btn-text-color: var(--v-theme-error);
}

.pm-btn__content {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}

.pm-btn:active:not(:disabled):not(.pm-btn--disabled) {
  scale: 0.97;
}

.pm-btn:focus-visible {
  outline: none;
  box-shadow: var(--pm-ring-focus);
}

.pm-btn:disabled,
.pm-btn--disabled {
  opacity: var(--pm-alpha-35);
  cursor: default;
  pointer-events: none;
}

.pm-btn--loading {
  opacity: 1;
}

.pm-btn--loading .pm-btn__content {
  visibility: hidden;
}

.pm-btn__spinner {
  position: absolute;
  inset: 0;
  margin: auto;
}

.pm-btn--block {
  display: flex;
  width: 100%;
}

/* Tailles */
.pm-btn--sm {
  height: 32px;
  padding: 0 12px;
  font-size: var(--pm-text-sm);
}

.pm-btn--sm .pm-btn__content {
  gap: 6px;
}

.pm-btn--md {
  height: 40px;
  padding: 0 18px;
  font-size: var(--pm-text-md);
}

.pm-btn--lg {
  height: 48px;
  padding: 0 24px;
  font-size: var(--pm-text-lg);
}

/* Plein */
.pm-btn--fill {
  background: rgb(var(--pm-btn-color));
  color: rgb(var(--v-theme-pmWhite));
}

.pm-btn--fill:hover {
  box-shadow: 0 6px 18px rgba(var(--pm-btn-color), var(--pm-alpha-35));
}

/* Contour */
.pm-btn--outline {
  border-color: rgba(var(--pm-btn-text-color), var(--pm-alpha-50));
  color: rgb(var(--pm-btn-text-color));
}

/* Texte */
.pm-btn--text {
  color: rgb(var(--pm-btn-text-color));
}

.pm-btn--text.pm-btn--sm {
  padding: 0 8px;
}

.pm-btn--outline:hover,
.pm-btn--text:hover {
  background: rgba(var(--pm-btn-color), var(--pm-alpha-8));
}
</style>
