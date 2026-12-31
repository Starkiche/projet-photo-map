<template>
  <!-- Bandeau photo en haut d'une page (Adresses de la communauté, Plans de voyage, Défi). Par défaut :
       grande photo arrondie qui avance doucement à l'arrivée, dégradé sombre, titre en Fraunces et
       sous-titre par-dessus. `split` : texte à gauche, photo entière à droite. Slot par défaut : contenu
       sous le sous-titre (pastilles…) ; slot `actions` : boutons. -->
  <section class="page-hero" :class="{ 'page-hero--compact': compact, 'page-hero--split': split, 'page-hero--title-top': titleTop }">
    <img :src="image" alt="" class="page-hero__img" :style="{ objectPosition: focus }" />
    <div class="page-hero__shade" />
    <div class="page-hero__content">
      <div class="page-hero__text">
        <span v-if="eyebrow" class="page-hero__eyebrow">
          <v-icon v-if="icon" :icon="icon" size="16" />
          {{ eyebrow }}
        </span>
        <h1 class="page-hero__title">{{ title }}</h1>
        <p v-if="subtitle" class="page-hero__subtitle">{{ subtitle }}</p>
        <slot />
      </div>
      <div v-if="$slots.actions" class="page-hero__actions">
        <slot name="actions" />
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import '@fontsource-variable/fraunces'

withDefaults(
  defineProps<{
    image: string
    title: string
    subtitle?: string
    eyebrow?: string
    icon?: string
    // Partie de la photo à garder visible (object-position), ex. « 50% 70% ».
    focus?: string
    // Moins haut (colonne étroite, ex. page Défi).
    compact?: boolean
    // Côte à côte : texte à gauche sur fond sombre, photo entière (non recadrée) à droite ; photo
    // au-dessus du texte sur mobile.
    split?: boolean
    // Titre en haut de la photo, le reste (pastilles, boutons) en bas.
    titleTop?: boolean
  }>(),
  { focus: '50% 50%', compact: false, split: false, titleTop: false }
)
</script>

<style scoped>
.page-hero {
  position: relative;
  display: flex;
  align-items: flex-end;
  min-height: 300px;
  overflow: hidden;
  border-radius: var(--pm-radius-xl);
  background: rgb(var(--v-theme-pmForestDeep));
  color: rgb(var(--v-theme-pmWhite));
  isolation: isolate;
}

.page-hero--compact {
  min-height: 240px;
}

/* La photo avance doucement à l'arrivée sur la page. */
.page-hero__img {
  position: absolute;
  inset: 0;
  z-index: -2;
  width: 100%;
  height: 100%;
  object-fit: cover;
  animation: page-hero-zoom 9s ease-out both;
}

@keyframes page-hero-zoom {
  from {
    scale: 1.1;
  }
  to {
    scale: 1;
  }
}

.page-hero__shade {
  position: absolute;
  inset: 0;
  z-index: -1;
  background:
    linear-gradient(90deg, rgba(var(--v-theme-pmBlack), var(--pm-alpha-75)) 0%, rgba(var(--v-theme-pmBlack), var(--pm-alpha-50)) 45%, rgba(var(--v-theme-pmBlack), var(--pm-alpha-4)) 75%),
    linear-gradient(0deg, rgba(var(--v-theme-pmBlack), var(--pm-alpha-60)) 0%, transparent 55%);
}

.page-hero__content {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 20px;
  width: 100%;
  padding: 32px 36px;
}

.page-hero__text {
  max-width: 620px;
  min-width: 0;
}

.page-hero__eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 10px;
  padding: 4px 12px;
  border: 1px solid rgba(var(--v-theme-pmWhite), var(--pm-alpha-35));
  border-radius: var(--pm-radius-pill);
  background: rgba(var(--v-theme-pmWhite), var(--pm-alpha-12));
  backdrop-filter: blur(6px);
  font-size: var(--pm-text-xs);
  font-weight: 800;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

/* !important : typography.scss impose la taille des h1. */
.page-hero__title {
  margin: 0;
  font-family: 'Fraunces Variable', Georgia, serif;
  font-size: clamp(2rem, 4vw, 3rem) !important;
  font-weight: 700;
  line-height: 1.05 !important;
  letter-spacing: -0.02em;
  text-shadow: 0 2px 16px rgba(var(--v-theme-pmBlack), var(--pm-alpha-35));
}

.page-hero__subtitle {
  margin: 10px 0 0;
  font-size: var(--pm-text-lg);
  line-height: 1.55;
  opacity: var(--pm-alpha-90);
}

.page-hero__actions {
  display: flex;
  flex-shrink: 0;
  gap: 10px;
}

/* ---------- Côte à côte (photo entière) ---------- */
.page-hero--split {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr);
  align-items: stretch;
  min-height: 0;
  background: linear-gradient(135deg, rgb(var(--v-theme-pmForest)) 0%, rgb(var(--v-theme-pmForestDeep)) 100%);
}

/* Photo : sa hauteur naturelle fixe celle du bandeau (photo entière) ; si le texte est plus haut,
   elle remplit quand même toute la hauteur, légèrement recadrée. */
.page-hero--split .page-hero__img {
  position: relative;
  inset: auto;
  z-index: 0;
  grid-column: 2;
  grid-row: 1;
  height: 100%;
  object-fit: cover;
  animation: none;
}

.page-hero--split .page-hero__shade {
  display: none;
}

.page-hero--split .page-hero__content {
  grid-column: 1;
  grid-row: 1;
  align-items: center;
  padding: 36px 40px;
}

.page-hero--split .page-hero__content,
.page-hero--split .page-hero__text {
  flex-direction: column;
  align-items: flex-start;
}

/* Texte centré verticalement à côté de la photo. */
.page-hero--split .page-hero__content {
  justify-content: center;
}

/* Colonne étroite (page Défi) : plus de place pour le texte, titre un peu plus petit. */
.page-hero--split.page-hero--compact {
  grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr);
}

.page-hero--compact .page-hero__title {
  font-size: clamp(1.8rem, 3vw, 2.3rem) !important;
}

.page-hero--split.page-hero--compact .page-hero__content {
  padding: 28px 26px;
}

/* Mobile : photo pleine largeur au-dessus (hauteur limitée, légèrement recadrée), texte dessous. */
@media (max-width: 559px) {
  .page-hero--split,
  .page-hero--split.page-hero--compact {
    grid-template-columns: minmax(0, 1fr);
  }

  .page-hero--split .page-hero__img {
    grid-column: 1;
    grid-row: 1;
    width: 100%;
    height: auto;
    aspect-ratio: 16 / 10;
    object-fit: cover;
  }

  .page-hero--split .page-hero__content {
    grid-row: 2;
    padding: 22px 20px 24px;
  }
}

@media (max-width: 559px) {
  .page-hero {
    min-height: 260px;
    border-radius: var(--pm-radius-xl);
  }

  .page-hero__content {
    flex-direction: column;
    align-items: flex-start;
    padding: 22px 20px;
  }

  .page-hero__shade {
    background: linear-gradient(0deg, rgba(var(--v-theme-pmBlack), var(--pm-alpha-90)) 0%, rgba(var(--v-theme-pmBlack), var(--pm-alpha-35)) 60%, rgba(var(--v-theme-pmBlack), var(--pm-alpha-12)) 100%);
  }
}

/* ---------- Titre en haut de la photo ---------- */
.page-hero--title-top {
  align-items: stretch;
}

.page-hero--title-top .page-hero__text {
  display: flex;
  flex-direction: column;
  align-self: stretch;
  justify-content: space-between;
}

/* Mobile : le voile y est presque transparent en haut, on l'assombrit derrière le titre. */
@media (max-width: 559px) {
  .page-hero--title-top .page-hero__text {
    flex: 1;
  }

  .page-hero--title-top .page-hero__shade {
    background:
      linear-gradient(180deg, rgba(var(--v-theme-pmBlack), var(--pm-alpha-60)) 0%, transparent 45%),
      linear-gradient(0deg, rgba(var(--v-theme-pmBlack), var(--pm-alpha-75)) 0%, transparent 60%);
  }
}

@media (prefers-reduced-motion: reduce) {
  .page-hero__img {
    animation: none;
  }
}
</style>
